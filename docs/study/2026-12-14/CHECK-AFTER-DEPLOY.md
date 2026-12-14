# Round A issues: what to check after the deploy

> **13:00 UTC, from stream K:** `unplayedFix` (`6cb75b40`), cited in the rows for #39, K's stage rule and the revision rule, is removed in K's next push: with `playtest.open_stage_unplayed` a warning it could never act, and acting on a warning would rewrite a published game's missions on republish. Revisions still reach the same drop through the ladder's `dropUnplayed` when the code is an error.


The checklist stream J works through once the fixes below are on `main` and deployed. One row per round A issue (90, #33 to #122) plus #124 and #125 to #145 (filed from round A's real-player passes), grouped by owner stream, blockers first. **An issue closes only when its fix is on `main` and the row's observation is seen in a new round B game or a replay of the stored round A bundle.** Causes, fixes and checks are in [../ROOT-CAUSES.md](../ROOT-CAUSES.md); the issues themselves in [ISSUES-A.md](ISSUES-A.md) and [issues-a.json](issues-a.json) (whose "Check to add" and "Done when" each row follows).

State is as the branches showed on 2026-12-14 at about 12:00 UTC. "In Milestone 1" says whether the fix commit named in a row or in ROOT-CAUSES.md is an ancestor of `065061ef` on `origin/claude/dazzling-turing-xmvez6` (11:57 UTC), the code tree the lead named for Milestone 1, checked with `git merge-base --is-ancestor` over every hash in this file and in ROOT-CAUSES.md. Since the previous pass (`8857f0b1`) the tree took stream L's whole second phase, K's `42e5afb8`, `662eb6b8` and `c77ebdaf` (as `065061ef`), G's `afc80b2c` and `d7d45b04`, and the tips of B, C, D, E and I. It does not hold G's Milestone 2 tip `fa5be1e4` (#52, #53, #54, the open-world human pass, Bit Bounce's charge floor), K's Milestone 2 tip `aae9d3e9` (#42, #44, #72, #73, #74, #75, #103), or the base-seam checks `b1f2fdee` (F) and `497caf32` (I). **Nothing below is on `main` yet.** Branch names are short: "integration" is `claude/dazzling-turing-xmvez6`, `-regional` is `claude/dazzling-turing-xmvez6-regional`, and so on. "Fixed on integration" means the stream branch and the integration branch both hold the commit.

Six issues are already closed on GitHub by stream L (#35, #36, #37, #38, #98, #99, closed 09:07 UTC with "Fixed on `claude/dazzling-turing-xmvez6-regional`"). By this file's rule they are not done until their rows are ticked; reopen them or leave them closed with a link here, the lead decides.

## Milestone 1 claims to fix

Every issue whose fix is in `065061ef` (the Milestone 1 tree), whole or in part, so the live check after the deploy is one pass: follow each link to its row. Counts: 51 whole, 14 in part, 47 not in Milestone 1 (of 112 rows: the 90 round A issues, #124 and #125 to #145). The rows that are not issues (K's stage rule, a revision of an open world, the gallery's pages, the detective prompt, the title notice photographs, the creator's bar on a phone) are checked in the same pass.

- **K** (open worlds):
  - [#33](#i33) Finishing the finale does not win: whole
  - [#34](#i34) Arctic survival world fails to build: whole
  - [#41](#i41) Promised seals are not built: whole
  - [#46](#i46) ensureTargets puts targets in the wrong place or copies one: whole
  - [#71](#i71) "Escape the Spire Security" passes 0.1 s after it begins with 3 stars on: whole
  - [#78](#i78) A mission opens with a timed "Drive to the Signal Tower" at the Signal Tower: whole
  - [#79](#i79) Two places called "Drip Loft" 33 tiles apart: whole
  - [#84](#i84) "Ring the 3 Calm Bells" is one bell pressed three times: whole
  - [#111](#i111) The shop sells "Static Grenade" and "Static Grenades": whole
  - [#39](#i39) "Talk to" and "Reach" pass the tick they begin: part, missing it is a warning in Milestone 1 (the ladder drops unplayed stages only while it is an error, `42e5afb8`); compile-side drops come with Milestone 2
  - [#43](#i43) A "no fighting" open world ships with a sword-swinging crook, a defeat stage and a boss: part, missing hostile hazards and hunted animals in a peaceful open world
  - [#45](#i45) A build that cannot be proven spends ten minutes before it fails: part, missing failing early when the plan cannot be proven
  - [#83](#i83) A collect stage asks for the currency the player holds by the hundred: part, missing a collect counted from the stage's start for items that can be used up
- **L** (regional games):
  - [#35](#i35) A greeting carrying advance_quest passes two stages: whole
  - [#36](#i36) The accusation decides nothing: whole
  - [#37](#i37) Searching rooms early softlocks a find stage: whole
  - [#38](#i38) A climbing platformer ships as one flat boss arena: whole
  - [#65](#i65) The text pass cuts sentences at "Mr.": whole
  - [#66](#i66) Rooms a story beat should unlock are open from the start: whole
  - [#67](#i67) The ladder's "Opening locked ways" removes every lock and puzzle: whole
  - [#68](#i68) In a wave arena the boss is live from the start: whole
  - [#92](#i92) Engine grammar of names: whole
  - [#93](#i93) Model strings clipped mid-sentence: whole
  - [#94](#i94) Games far shorter than asked: whole
  - [#96](#i96) Regional cuts leave dead parts: whole
  - [#98](#i98) The "Frozen Pearls" chest gives nothing: whole
  - [#99](#i99) The top-view bot dies five times on spikes with a free lane: whole
  - [#101](#i101) No notice that a mystery is at the edge of what the engine makes: whole
  - [#104](#i104) The plan card repeats the loop among the systems and hides the camera: whole
  - [#107](#i107) renameProtected turned "Harvest Moon Stag" into invented syllables: whole
  - [#108](#i108) Wave counts disagree: whole
  - [#109](#i109) Wave rewards also lie in chests by the start: whole
  - [#117](#i117) The sheet promises ten to fifteen minutes for an open world while the spec says thirty: whole
  - [#118](#i118) After a big cut the briefing repeats the goal three times: whole
  - [#119](#i119) The sheet asks open-world questions for a side-view platformer: whole
  - [#121](#i121) Intake flags "police" as an 18+ theme for a cosy detective story: whole
  - [#69](#i69) Nothing to defend in a defend-the-field game: part, missing a defence that can be lost (needs a sim change); only the warning `quest.unguarded`
  - [#97](#i97) A wall-jump shaft right after a landing: the bot cannot route while checkWorld passes: part, missing nothing to fix on the branch (not reproduced); only a regression test that does not fail on the old code
  - [#102](#i102) "I am alone" became a cast of nine: part, missing the story stage and skills honouring "alone" (stream K)
  - [#120](#i120) Pearls in the Snow text: two toasts for one lie, an Accuse Altar that is not there: part, missing places named in model lines that are not in the built world
  - [#122](#i122) The Drowned Archive text: the hero called "Girl", a boss saying jump in a top view: part, missing forms of address and a boss coaching in its own voice
- **F** (gallery, job record, progress):
  - [#47](#i47) A failed job says only "Something went wrong"; a cut game keeps no build record: whole
  - [#112](#i112) The progress list shows "Writing, casting and painting" running during playtesting: whole
  - [#113](#i113) While the plan is written the progress screen shows 5% and every stage pending: whole
  - [#48](#i48) Job.changes says what a mission is now, not what was lost: part, missing K's mission-stage sentence (Milestone 2, `aae9d3e9`)
- **D** (controls and promises):
  - [#49](#i49) Games ship with verify errors: failed checklist lines relabelled warnings: whole
  - [#114](#i114) verify's flag.unused is false for flags read by barks and endings: whole
- **G** (difficulty):
  - [#100](#i100) No difficulty question for a story adventure; "no fighting" ships as standard: whole
  - [#51](#i51) A game asked to be tough plays gentle: part, missing the open-world human pass and the check both ways are Milestone 2; Fog and Rye's tough boss is not closable by multipliers
  - [#124](#i124) Tough is not tough: a "tough precision platformer" is won in 37 s with no death: part, missing the check both ways (`human.boss_trivial` as well as `human.boss_hard`) is Milestone 2
- **I** (art):
  - [#55](#i55) The picker lets role and one shared word beat the look tags: whole
  - [#56](#i56) The small asset-match model overrules a better offline match: whole
  - [#57](#i57) Wrong species, sex or style: whole
  - [#58](#i58) Library gaps: no goat mount, scarecrow, crow, hotel interior, owlet: whole
  - [#59](#i59) The tile set follows the wrong biome: whole
  - [#60](#i60) Object art comes only from the mechanic's role: whole
  - [#87](#i87) Vehicles: an unused picture beats the right kind; no police art for siren cars: whole
  - [#88](#i88) Projectiles use the shooter's tags: whole
  - [#89](#i89) A 1930s town gets modern cars and a vending machine: whole
  - [#129](#i129) A landmark is drawn as a fire hydrant as tall as a house: part, missing two indoor landmarks still get small props; the check `9785a509` is in, the fix came with I's art
- **B** (visuals):
  - [#61](#i61) Image allowance unused or spent on minor sprites: whole
  - [#62](#i62) One character, two looks: whole
  - [#63](#i63) The title card copies a wrong player sprite: whole
- **C** (mechanics):
  - [#91](#i91) Riding a mount over a doorway takes the rider inside on foot: whole
  - [#90](#i90) "Drive to" for a goat you ride: part, missing compile's default stage text and model dialogue still say "Drive to"
- **R** (runtime): none.
- **Rows that are not issues, checked in the same pass:** [K's stage rule](#k-rule) (part: in Milestone 1 as a warning; `47e96ef`, `39747f7`, `389dcf6`, `56153c0`, `6cb75b40`, `42e5afb8`); [the title notice photographs](#x-title-notice) (whole: `cab7ff9f`; a confirmation on the live site); [the creator's bar at 390 px](#x-creator-bar) (open, not in Milestone 1); [a revision of a round A open world](#k-revise) (whole: `8ad6568e`, `56ad8743`, `6cb75b40`); [the gallery's pages](#f-pages) (whole: `18a05a80`); [the detective prompt](#l-detective) (part: a smoke run on L's branch still shipped a husk).

## Not in Milestone 1

- **K**: [#40](#i40), [#42](#i42), [#44](#i44), [#72](#i72), [#73](#i73), [#74](#i74), [#75](#i75), [#76](#i76), [#77](#i77), [#80](#i80), [#81](#i81), [#82](#i82), [#85](#i85), [#103](#i103), [#110](#i110), [#128](#i128).
- **L**: [#64](#i64), [#70](#i70), [#95](#i95), [#105](#i105), [#106](#i106), [#127](#i127), [#135](#i135), [#136](#i136), [#137](#i137), [#138](#i138), [#145](#i145).
- **F**: none.
- **D**: [#50](#i50), [#115](#i115).
- **G**: [#52](#i52), [#53](#i53), [#54](#i54), [#86](#i86), [#116](#i116), [#125](#i125).
- **I**: none.
- **B**: none.
- **C**: [#130](#i130), [#131](#i131), [#139](#i139).
- **R**: [#126](#i126), [#132](#i132), [#133](#i133), [#134](#i134), [#140](#i140), [#141](#i141), [#142](#i142), [#143](#i143), [#144](#i144).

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

## Stream K (open worlds), 29 issues

| Issue | Sev | State | In Milestone 1 | What to see after the deploy | Done |
|---|---|---|---|---|---|
| <a id="i33"></a>#33 Finishing the finale does not win | blocker | fixed on integration at `ce3952a` | yes `ce3952a` | `RP sky-shepherd`: reports `open.win_not_finale` and `playtest.open_finale_no_win`; with `--ladder`, `winFix` makes the win the finale quest and the run passes. `NEW 04`: `BP` ends with `mode: won` right after "Calm the Storm Crown" (or the new finale), no "Defeat Rumble" line after it. The boss too hard for relaxed (stream G): same window per difficulty; done when the relaxed remake's boss, if it has one, is won on try 1 or 2 by a newcomer (not yet re-verified on Woolwind's bundle) Republishing (the lead): ringside-couriers, sky-shepherd and drowned-archive are the round A games to be republished after this check; cannery-row's win was legal and it is not republished on this line. | [ ] |
| <a id="i34"></a>#34 Arctic survival world fails to build | blocker | fixed on integration at `170db22`, `61c434d`, `d0cbbae` | yes `170db22`, `61c434d`, `d0cbbae` | `NEW 03`: the job is done (not failed), `inspect.md` shows tool tiers above 0 and the mast-repair ending as the finale; `job.json` changes have no "every block ... tier 0" line. Offline: `replay.ts --ladder` on the stored stand-in run (`data/ice-shelf/local-standin.tar.gz`) passes on the first full run with four tiers and eleven missions | [ ] |
| <a id="i39"></a>#39 "Talk to" and "Reach" pass the tick they begin | major | fixed on integration: `56153c0` (sim: talk and reach count only during the stage), `47e96ef` and `39747f7` (verify `playtest.open_stage_unplayed`; acceptance expects none), `389dcf6` (compile merges a repeated stage; the ladder drops an unplayed stage). `unplayedFix` for revisions and reverify (`6cb75b40`) is on `-openworld` only. Known weakness (K): the shipped cannery-row bundle, chained, softlocks in `sals_price` | part `56153c0`, `47e96ef`, `39747f7`, `389dcf6`, `42e5afb8`: `playtest.open_stage_unplayed` is a warning in Milestone 1 and the ladder drops unplayed stages only while it is an error (`42e5afb8`, now in `065061ef`); compile-side drops come with Milestone 2 | `RP ringside-couriers`, `RP cannery-row`, `RP sky-shepherd`: verify reports `playtest.open_stage_unplayed` on the stages `BP` lists today as "Stages never seen active". `NEW 01`, `NEW 02`, `NEW 04`: no stage in `botplay.md` "Stages never seen active"; Rain Courier's crew choice is offered in play | [ ] |
| <a id="k-rule"></a>(K's stage rule, #39 and #71) Every talk, reach and law-escape stage is played after it begins; a stage that passes in the step it begins is `playtest.open_stage_unplayed` and the creation ladder drops it | (rule) | in Milestone 1 as a WARNING: `47e96ef`, `39747f7`, `389dcf6`, `56153c0` and `6cb75b40` (`unplayedFix`); stream K made `playtest.open_stage_unplayed` a warning for Milestone 1 because as an error it cost most jobs a second playtest, and the sim rule is unchanged (merge `fdcafe5e`). `42e5afb8` (the ladder drops unplayed stages only while the report is an error) is in `065061ef`, so in Milestone 1 an unplayed stage ships as it is, reported as a warning. Per stream K the rule fails nearly every stored open world, round A's three among them; compile-side drops are being added so it can be an error again (Milestone 2) | part (warning) `47e96ef`, `39747f7`, `389dcf6`, `56153c0`, `6cb75b40`, `42e5afb8` | `T packages/verify/src/dynamic/open/unplayed.test.ts`. Replays: `RP cannery-row`, `RP ringside-couriers`, `RP sky-shepherd` each list `playtest.open_stage_unplayed` as a warning on the stages of #39 (ringside-couriers-01, cannery-row-01, sky-shepherd-06) and #71 (ringside-couriers-05). Round B's eight open worlds `NEW 01 02 03 04 11 12 14 15` on the Milestone 1 build (K's expectation): talk and reach stages really played ("Stages never seen active" in `botplay.md` lists none of them), the finale ends the game, the last place is locked; record verify's unplayed warnings per game in the round B table. Chases kept as chases and islands come only with Milestone 2 | [ ] |
| <a id="i40"></a>#40 The ending choice is never offered, comes after the win, or does nothing | major | in progress (part of K's first wave; no commit, no cause written) | no | `RP ringside-couriers`, `RP cannery-row`, `RP sky-shepherd`: a verify error names the unreachable ending or choice. `NEW 01`, `NEW 02`, `NEW 04`: the story's choice is offered before the win and `BP` reaches two different endings | [ ] |
| <a id="i41"></a>#41 Promised seals are not built | major | fixed on integration at `74efd52`, `b1d4de3b`; finale-seal gaps (code review 4, finding 5) left for Milestone 2 | yes `74efd52`, `b1d4de3b` | `RP ringside-couriers`: reports `open.finale_open`; `--ladder`: `gateFix` shuts Neon Mile to the Governor's Spire behind `spire_keycard`, solver still wins. `NEW 01`: from a fresh start the Spire is shut; no win without the story missions (`BP` finale probe) Republishing (the lead): ringside-couriers, sky-shepherd and drowned-archive are the round A games to be republished after this check; cannery-row's win was legal and it is not republished on this line. | [ ] |
| <a id="i42"></a>#42 The ladder cuts chases to plain drives | major | fixed on `-openworld` at `aae9d3e9`, Milestone 2: `bbf90e5b` (sim: a crewless chase target is driven, waits until the player is in a vehicle or hurts it; a ram takes a fixed share of its health, `MISSION.chaseRams`), `4e68c359` (bot fetches a fast ride first, never boards the target), `af6f46fd` (compile starts the target a district away; the ladder's first chase rung `fairChase`). On the ringside reconstruction the finale's chase passes in 31 s | no | `NEW 01`: the finale still has its hover-bike chase (a `chase` stage in `inspect.md`), or `job.json` changes say "The chase in ... became a drive" | [ ] |
| <a id="i43"></a>#43 A "no fighting" open world ships with a sword-swinging crook, a defeat stage and a boss | major | part fixed on integration: D's `peaceFix` (`96b6384`) and second tip `ce2b9c20` (an item a quest needs that only an enemy dropped goes into a chest), K's no boss stage for a combat-none finale (`ce3952a`), D's prompt line (`0185d05f`). Missing: hostile hazards and hunted animals in a peaceful open world | part `96b6384`, `ce3952a`, `0185d05f`, `ce2b9c20` | `NEW 04`: the crook is weapon kind `none`, no `defeat` stage, no boss in the win, checklist line "no fighting" met in `inspect.md`; if not met, the job failed with "You asked for no fighting ...". `T packages/pipeline/src/stages/promises.test.ts` "open-world ladder: Woolwind as written ships peaceful" | [ ] |
| <a id="i44"></a>#44 Floating sky islands come out as continuous ground | major | fixed on `-openworld` at `aae9d3e9`, Milestone 2 (part): `5887c89` (`spec.open.layout: "islands"`, `worldgen/src/open/islands.ts`), `ae144c6` (car routes, bot and traffic over bridges). Still open: the pipeline does not set the field; renderers draw a sky channel as water (stream B) | no | `NEW 04`: `spec.open.layout` is `islands`; the map (screenshot from `play-live.mjs`) shows separate islands joined by bridges, and `BP` crosses them | [ ] |
| <a id="i45"></a>#45 A build that cannot be proven spends ten minutes before it fails | major | part fixed on integration at `61c434d` (preview note on the tool ladder); failing early stays open | part `61c434d` | `NEW 03` and `NEW 12`: `timeline.jsonl` shows the "tool ladder before the fill" note; if a job fails, the time from the last model call to the verdict is recorded and compared with ice-shelf's 4.5 minutes | [ ] |
| <a id="i46"></a>#46 ensureTargets puts targets in the wrong place or copies one | major | fixed on integration at `31c2077e`; its three tests fail on base code `35da3d6` (K) | yes `31c2077e` | `NEW 02` and `NEW 01`: in `inspect.md` every destroy target stands in the district the stage names, never the player's home; no "3 Relay Mast As" (a lettered family counts its members) | [ ] |
| <a id="i71"></a>#71 "Escape the Spire Security" passes 0.1 s after it begins with 3 stars on | minor | fixed on integration at `56153c0` (an escape from the law needs the stars under the stage's bound and never passes in the tick it begins) | yes `56153c0` | `NEW 01`: the escape stage in `BP` lasts until the wanted level is 0; `RP ringside-couriers` reports it under `playtest.open_stage_unplayed` | [ ] |
| <a id="i72"></a>#72 Text still describes stages the ladder removed | minor | fixed on `-openworld` at `aae9d3e9`, Milestone 2: `f31f86e1`, merged with D's and the gallery's changes in `4e6b9232` (`stages/changes-missions.ts`: one plain sentence per loss from the objective before and after) | no | `NEW 01` and `NEW 04`: when the ladder changed a mission, `job.json` changes carry one sentence per loss ("The chase in X became a drive to Y: the playtest could not catch the Z.", "X lost its time limit.", "The stealth step in X was removed."), and no mission description, giver line or call in `inspect.md` still describes the removed stage | [ ] |
| <a id="i73"></a>#73 The boss is fought under "Clear the guards" | minor | fixed on `-openworld` at `aae9d3e9`, Milestone 2: `c847f6f7`, `9347b152` (a clear stage spares a boss and his summons that a later stage fights; a begin call queued as its mission ends is dropped; a boss who is down does not call) | no | `NEW 01` and `NEW 02`: the finale's `BP` trace fights the boss under its own stage, after the clear; the boss's taunt plays before his death | [ ] |
| <a id="i74"></a>#74 After an escort the guide sends the player to the NPC's home district | minor | fixed on `-openworld` at `aae9d3e9`, Milestone 2: `e640c58b`, `4a11be9f` (the guide words the place from where the NPC stands) | no | `NEW 01` (or any escort in 01, 02, 11, 15): the stage after an escort names the landmark nearest where the NPC now stands (guide line in `BP` trace or `play-live` screenshot) | [ ] |
| <a id="i75"></a>#75 Mission enemies spawn on top of the player and die in a second | minor | fixed on `-openworld` at `aae9d3e9`, Milestone 2: `460529db` (`open/missions/spawns.ts`, `OPEN_FAIR.missionSpawnReach`) | no | `NEW 01`, `NEW 02`: `BP` shows mission enemies alive for more than a few seconds; no hostile spawns inside view (`play-live` screenshot at the stage start) | [ ] |
| <a id="i76"></a>#76 Mission lines name a different place than the target | minor | not started (K second wave) | no | `NEW 02` and `NEW 04`: every stage line's place in `inspect.md` matches the district of its target ("Find 3 Wool Tufts at Storm Crown" style lines gone) | [ ] |
| <a id="i77"></a>#77 "Yard Courier" promises deliveries and sends the player to drive taxi fares | minor | not started (K second wave) | no | `NEW 01`: a job stage has a non-empty ref matching its line (courier job for a delivery line) in `inspect.md` | [ ] |
| <a id="i78"></a>#78 A mission opens with a timed "Drive to the Signal Tower" at the Signal Tower | minor | fixed on integration at `04024933` (K's root-cause entry names it by its worker hash `4a4f4ac`), with `10cfcfa`, `ee68769` for a first reach | yes `04024933`, `10cfcfa`, `ee68769` | `NEW 01`: no mission's first stage goes to where the mission is offered (`inspect.md` missions list); `RP ringside-couriers --ladder` or a recompile logs "its first stage went to ..." | [ ] |
| <a id="i79"></a>#79 Two places called "Drip Loft" 33 tiles apart | minor | fixed on integration at `cb74679b` (K's entry names the worker hash `2e2eae3`) | yes `cb74679b` | `NEW 01`: no two landmarks share a name in `inspect.md`; the home is bought at its own door | [ ] |
| <a id="i80"></a>#80 Companions join before the story frees or meets them | minor | not started (K second wave) | no | `NEW 02`: no companion joins before the mission that frees or meets them (`inspect.md` story order) | [ ] |
| <a id="i81"></a>#81 The Cannery Key sits in a strongbox reachable two missions early | minor | not started (K second wave) | no | `NEW 02`: the key that gates the cannery has no source reachable before the mission that hands it out (`BP` finale probe from a fresh start cannot enter) | [ ] |
| <a id="i82"></a>#82 "Tame your first sky-goat" tames a Cloud Sheep, and the player already owns the goat | minor | not started (K second wave) | no | `NEW 04`: the tame stage names the steed the mission is about, and the start vehicle is not the mission's reward | [ ] |
| <a id="i83"></a>#83 A collect stage asks for the currency the player holds by the hundred | minor | part fixed on integration at `7caa382d`; missing (K): a collect counted from the stage's start for items the player may have used up (a sim rule; under #39's rule such a stage is reported unplayed and dropped) | part `7caa382d` | `NEW 04`: no collect stage of the currency; `BP` shows no collect stage passing in its first tick | [ ] |
| <a id="i84"></a>#84 "Ring the 3 Calm Bells" is one bell pressed three times | minor | fixed on integration at `089b1b46` | yes `089b1b46` | `NEW 04`: a lettered family of switches is one stage per bell (`inspect.md`); in `BP` each bell is used once | [ ] |
| <a id="i85"></a>#85 Side activities ship unplayed; the bot remounts every second | minor | not started (K second wave) | no | `NEW 04`: `botplay.md` lists the side activities as played (or the build report names them as unproven), no remount loop in the trace | [ ] |
| <a id="i103"></a>#103 The open-world map legend calls every law faction "the police" | minor | fixed on `-openworld` at `aae9d3e9`, Milestone 2: `96a88d5d` (`markerName(icon, law)`) | no | `NEW 01`: the map legend (pause map screenshot in `play-live`) says "Spire Security", not "police" | [ ] |
| <a id="i110"></a>#110 Races are six checkpoints on one street and last six seconds | polish | in progress (K worker E took it; not among the merged minors) | no | `NEW 01`, `NEW 02`, `NEW 14`: each race in `BP` lasts well beyond six seconds and spans more than one street | [ ] |
| <a id="i111"></a>#111 The shop sells "Static Grenade" and "Static Grenades" | polish | fixed on integration at `8631d093` | yes `8631d093` | `NEW 01`: no two items differ only by a plural ending in `inspect.md`; ammo has its own name ("... Pack", "... Rounds") | [ ] |
| <a id="k-revise"></a>(streams E and K) A revision of a round A open world ends "published" or not counted, never "unproven" for a fault the edit did not make | (rule) | in Milestone 1: E's tip `8ad6568e` ("a fault the game had before the edit never costs an edit": a direct edit refuses only new blocking problems; the model-free open-world repairs pass the confinement guard only when the published game had the error), K's test `56ad8743` (`stages/published-open.test.ts`) and `unplayedFix` (`6cb75b40`) | yes `8ad6568e`, `56ad8743`, `6cb75b40` | On the live site, one edit prompt on one round A open world (Rain Courier or Fog and Rye, from the round's `revisions`): the job's `JobRevision` outcome is `published` (the new version loads, the change list names what changed, a repaired lock is named) or one of the not-counted endings (`unchanged`, `refused`, `unsupported`). `unproven` whose reason is a fault the stored game already had (`open.finale_open`, `open.win_not_finale`, `playtest.open_stage_unplayed`) is a failure of this row; record the outcome and reason Republishing (the lead): ringside-couriers, sky-shepherd and drowned-archive are the round A games to be republished after this check; cannery-row's win was legal and it is not republished on this line. | [ ] |
| <a id="i128"></a>#128 "Flask Hunt" finds any stash, not flasks | minor | not started | no | `NEW 02`: a side mission named for the collectible counts that collectible (the chip moves), and the collectible's text states the world's real total | [ ] |

## Stream L (regional games), 39 issues

| Issue | Sev | State | In Milestone 1 | What to see after the deploy | Done |
|---|---|---|---|---|---|
| <a id="i35"></a>#35 A greeting carrying advance_quest passes two stages | blocker | fixed on integration at `704c1626`, `328b8643`, `d35c5277` (closed on GitHub) | yes `704c1626`, `328b8643`, `d35c5277` | `RP drowned-archive`: the Golem and the Ink Warden are fought (no win at 76 s); `RP pumpkin-watch`: "Survive 5 waves" is played; `RP hotel-heron`: "Find the Torn Glove" shows. `NEW 06`, `NEW 07`, `NEW 08`: `BP` has every stage seen active and the stored form warns no `quest.action_spent` Republishing (the lead): ringside-couriers, sky-shepherd and drowned-archive are the round A games to be republished after this check; cannery-row's win was legal and it is not republished on this line. | [ ] |
| <a id="i36"></a>#36 The accusation decides nothing | blocker | fixed on integration at `5c044752`, `2213f1a9`, `0f605b9a` (closed on GitHub). The prompt half `fe3a4937` was reverted (`30accc67`, `-regional`) until real-model evidence: a smoke run with the default models did not show it producing losing options. Not addressed: only three of the six guests can be accused | yes `5c044752`, `2213f1a9`, `0f605b9a` | `RP hotel-heron`: FAIL with `choice.decides_nothing`; `--ladder` repairs it and passes. `NEW 08`: `BP`'s `choices` stage shows a win on the right guest and a loss on a wrong one; labels carry no bracketed result | [ ] |
| <a id="i37"></a>#37 Searching rooms early softlocks a find stage | blocker | fixed on integration at `704c1626`, test `99992f1d` (closed on GitHub) | yes `704c1626` (test `99992f1d`) | `RP hotel-heron` passes; `T packages/verify/src/solver/conversation.test.ts` "hotel-heron: the find and bring stages pass when the quest reaches them". In `NEW 08`, play-live with the clue picked up before its stage: the find stage completes | [ ] |
| <a id="i38"></a>#38 A climbing platformer ships as one flat boss arena | blocker | fixed on integration at `d0b5a144`, `0b241b9d` (closed on GitHub); the climb itself passing depends on #53 (not started) | yes `d0b5a144`, `0b241b9d` | `NEW 05`: either the game keeps at least two places with jumps and hazards (`inspect.md` regions and beats), or the job failed with the plain `structure.core_lost` sentence. Never one flat arena | [ ] |
| <a id="i64"></a>#64 Nobody is questioned and no lie is caught | major | not started (L W2 list) | no | `NEW 08`: at least one conversation per suspect offers showing a clue, and a caught lie opens something (`inspect.md` dialogue) | [ ] |
| <a id="i65"></a>#65 The text pass cuts sentences at "Mr." | major | fixed on integration (in `065061ef`) at `89ef369d` | yes `89ef369d` | `IN hotel-heron` (text pass re-run through `RP hotel-heron --ladder`): goal and win text keep "Mr. Finch"; `NEW 08`: no goal, title or end card ends at a title or reads "Decide what to do." | [ ] |
| <a id="i66"></a>#66 Rooms a story beat should unlock are open from the start | major | fixed on integration (in `065061ef`) at `be7e9deb`, `04c973bf` | yes `be7e9deb`, `04c973bf` | `RP hotel-heron`: warning `object.story_door_ungated` on the two doors. `NEW 08`: Lady Vane's and Mr. Finch's doors stay shut in `play-live` until their lies are caught | [ ] |
| <a id="i67"></a>#67 The ladder's "Opening locked ways" removes every lock and puzzle | major | fixed on integration (in `065061ef`) at `deb50e4e`; one sentence per opened lock `30accc67` | yes `deb50e4e` | `RP drowned-archive --ladder`: if a lock rung runs, only the named region's gate opens and no key is left without a door. `NEW 06`: keys open doors in `inspect.md`, or `job.json` changes name each lock opened and key removed | [ ] |
| <a id="i68"></a>#68 In a wave arena the boss is live from the start | major | fixed on integration (in `065061ef`) at `bd2bdd45` | yes `bd2bdd45` | `RP pumpkin-watch`: warning `quest.boss_before_waves` gone after the rebuild; `NEW 07`: in `BP` the Stag appears after the last wave, and waves 8 and 9 are played | [ ] |
| <a id="i69"></a>#69 Nothing to defend in a defend-the-field game | major | part fixed on integration (in `065061ef`) at `4d879ed9` (warning `quest.unguarded`); the losable defence stays open (needs a sim change) | part `4d879ed9` | `RP pumpkin-watch`: warning `quest.unguarded`. Stays open until `NEW 07` can be lost by losing the pumpkins | [ ] |
| <a id="i70"></a>#70 Directions in every mouth: villains give directions, givers send you to themselves | major | not started (L W4 list) | no | `NEW 01`, `NEW 02`, `NEW 04`, `NEW 08`: no hostile character or boss gives directions, no giver says "Talk to <self>" (`inspect.md` dialogue) | [ ] |
| <a id="i92"></a>#92 Engine grammar of names | minor | fixed on integration (in `065061ef`) at `c484f86c` | yes `c484f86c` | `NEW 02`: "Defeat Victor Krall ..." (no "the"); `NEW 05`: "in the Clock Face"; `NEW 01`: "Relay Masts" (guide lines in `BP` traces) | [ ] |
| <a id="i93"></a>#93 Model strings clipped mid-sentence | minor | fixed on integration (in `065061ef`) at `9c1b1af3` (with `e8ca0355`, `1702200b`) | yes `9c1b1af3`, `e8ca0355`, `1702200b` | `NEW 01`, `NEW 02`, `NEW 03`, `NEW 05`: summary, tone, plan pitch and choice labels end on a whole phrase; `inspect.md` has no `text.cut_off` | [ ] |
| <a id="i94"></a>#94 Games far shorter than asked | minor | fixed (warning only) on integration (in `065061ef`) at `ff9c2c90`, `04c973bf` | yes `ff9c2c90`, `04c973bf` | `NEW 05` and `NEW 08`: if the bots finish well under the minutes asked, `job.json` changes carry "The game is shorter than asked: about N minutes ..." and verify `pace.short` | [ ] |
| <a id="i95"></a>#95 18+ confirmed and strong language asked for, but the game has none | minor | not started (L W4 list) | no | `NEW 02` (mature confirmed): strong language present in dialogue lines in `inspect.md` | [ ] |
| <a id="i96"></a>#96 Regional cuts leave dead parts | minor | fixed on integration (in `065061ef`) at `2468e0db` | yes `2468e0db` | `RP clockwork-mouse --ladder`, `RP hotel-heron --ladder`: no `enemy.unused`, `item.key_unused` or `item.unobtainable`; Cold Cellar not dark without a lantern. `NEW 05`, `NEW 08`: same warnings absent | [ ] |
| <a id="i97"></a>#97 A wall-jump shaft right after a landing: the bot cannot route while checkWorld passes | minor | not reproduced by L on its branch (the bots cross the shaft); regression test `b06ce38b` on integration (in `065061ef`), which does not fail on that code | part `b06ce38b` | `NEW 05`: `BP` high bot routes every shaft that `checkWorld` passes (no stuck point in a wall-jump shaft) | [ ] |
| <a id="i98"></a>#98 The "Frozen Pearls" chest gives nothing | minor | fixed on integration (in `065061ef`) at `03ca4a32` (closed on GitHub) | yes `03ca4a32` | `RP hotel-heron --ladder`: the Frozen Pearls chest holds the Pearl Necklace; `NEW 08`: no `object.chest_empty` in `inspect.md` | [ ] |
| <a id="i99"></a>#99 The top-view bot dies five times on spikes with a free lane | minor | fixed on integration (in `065061ef`) at `68e78447` (closed on GitHub); generator half not done | yes `68e78447` | `T packages/verify/src/dynamic/nav-top.test.ts` "hotel-heron, world seed 2 ..."; `NEW 06`, `NEW 08`: `BP` shows no repeated hazard deaths, no world rerolls in `timeline.jsonl` for this reason | [ ] |
| <a id="i101"></a>#101 No notice that a mystery is at the edge of what the engine makes | minor | fixed on integration (in `065061ef`) at `ae3aab6e` (a partial-support notice for a mystery) | yes `ae3aab6e` | `NEW 08`: the sheet or plan (`intake.json`, `plan-0.json`) says what the game will and will not have before the build | [ ] |
| <a id="i102"></a>#102 "I am alone" became a cast of nine | minor | intake half fixed on integration (in `065061ef`) at `71dd200c`; the story stage and skills honouring it are stream K's, not done | part `71dd200c` | `NEW 03`: no on-map rival or shopkeeper and a non-boss finale (`inspect.md` cast) | [ ] |
| <a id="i104"></a>#104 The plan card repeats the loop among the systems and hides the camera | minor | fixed on integration (in `065061ef`) at `b08c0088` | yes `b08c0088` | `NEW 03`: `plan-0.json` systems do not repeat the loop and the plan shows the chosen camera (make-web screenshot of the plan) | [ ] |
| <a id="i105"></a>#105 The flooded archive has no water; the swim vest is never needed | minor | not started (L W3 list) | no | `NEW 06`: water where the archive is drowned and a stage that needs swimming (`BP` uses swim) | [ ] |
| <a id="i106"></a>#106 "Rescue" is a conversation: the scribes stay in the dungeon | minor | not started (L W1 list) | no | `NEW 06`: rescued people appear in town after their rescue stage (`play-live` screenshot of town) | [ ] |
| <a id="i107"></a>#107 renameProtected turned "Harvest Moon Stag" into invented syllables | minor | fixed on integration (in `065061ef`) at `50af09d3` | yes `50af09d3` | `NEW 07`: the boss keeps "Harvest Moon Stag" (or the creator's name) in goal, banners and tracker; no invented syllables in `inspect.md` | [ ] |
| <a id="i108"></a>#108 Wave counts disagree | minor | fixed on integration (in `065061ef`) at `c3c52cab` | yes `c3c52cab` | `RP pumpkin-watch`: the stage line reads the stage's own n ("Survive 4 waves"); `NEW 07`: survive stages add up to the region's waves and each line names its own count | [ ] |
| <a id="i109"></a>#109 Wave rewards also lie in chests by the start | minor | fixed on integration (in `065061ef`) at `372c276f` | yes `372c276f` | `RP pumpkin-watch`: warning `item.wave_and_chest`; `NEW 07`: no wave reward in a chest or treasure beat (`inspect.md`) | [ ] |
| <a id="i117"></a>#117 The sheet promises ten to fifteen minutes for an open world while the spec says thirty | polish | fixed on integration (in `065061ef`) at `ab67a19d` | yes `ab67a19d` | `NEW 01`, `NEW 02`: the sheet's length hint (`intake.json`) equals the plan's and `meta.minutes` | [ ] |
| <a id="i118"></a>#118 After a big cut the briefing repeats the goal three times | polish | fixed on integration (in `065061ef`) at `625410f7` | yes `625410f7` | `NEW 05`: goal and intro lines differ (`inspect.md` text dump); after any cut the briefing never repeats the goal | [ ] |
| <a id="i119"></a>#119 The sheet asks open-world questions for a side-view platformer | polish | fixed on integration (in `065061ef`) at `72808294` (identity hash of `side_emberwake` re-recorded on purpose, `e53394d7`) | yes `72808294` | `NEW 05`: `intake.json` offers no camera, size or features question | [ ] |
| <a id="i120"></a>#120 Pearls in the Snow text: two toasts for one lie, an Accuse Altar that is not there | polish | part fixed on integration (in `065061ef`) at `48da27e7` (double toast); wrong places in model lines stay open (with #76) | part `48da27e7` | `RP hotel-heron`: warning `text.double_toast`; `NEW 08`: one toast per caught lie (`play-live` log); no named place that is not in the built world (open part) | [ ] |
| <a id="i121"></a>#121 Intake flags "police" as an 18+ theme for a cosy detective story | polish | fixed on integration (in `065061ef`) at `e3bb5d9c` | yes `e3bb5d9c` | `NEW 08`: `intake.json` lists no mature theme | [ ] |
| <a id="i122"></a>#122 The Drowned Archive text: the hero called "Girl", a boss saying jump in a top view | polish | part fixed on integration (in `065061ef`) at `48da27e7`; forms of address and a boss coaching stay open | part `48da27e7` | `RP drowned-archive`: warnings `text.no_such_move`, `text.sign_repeats_banner`; `NEW 06`: no "jump" in a top-view game without vault, signs add to banners; (open part) no "Girl" | [ ] |
| <a id="l-detective"></a>(stream L) The detective prompt does not ship as a two-room husk | (rule) | #36 and #38 in Milestone 1 (a deciding choice is repaired or the job fails; the ladder keeps the core or fails with `structure.core_lost`); the prompt half of #36 was reverted (`30accc67`). L's own smoke run of this prompt on its branch with the default models (`265dd734`, `smoke-results/feedback-l-choice/`) shipped a husk: 2 regions, 3 people, 1 quest, no rules, checklist 4 of 8, a goal that asks to "Defeat Sable in the Bell Attic" in a no-fighting game | part | `NEW 08`: either the game has its rooms (`inspect.md` regions), its guests (people), and an accusation that decides the ending (`BP` `choices` stage: right guest wins, a wrong one loses), or the job failed with a plain sentence the creator reads. Two rooms and three people shipped as done is a failure of this row | [ ] |
| <a id="i127"></a>#127 A "no fighting" mystery places a biting hound on the only way on | major | not started | no | `NEW 08`: `inspect.md` lists no enemy that deals damage in a combat-none game; `play-live` reaches the end without losing health to an enemy | [ ] |
| <a id="i135"></a>#135 In a room that shuts its doors the guide never says what opens them | minor | not started | no | `NEW 06`: in a sealed room with live enemies the guide line names the room's foes and points at the nearest (`play-live` screenshot) | [ ] |
| <a id="i136"></a>#136 Nothing tells a person how the owl's shield works; item text points to a bell outside the locked room | minor | not started | no | `NEW 05`: while the shield is up the how-line says what drops it; no item or object text names a shield mechanic or pylon outside the boss's room | [ ] |
| <a id="i137"></a>#137 Rules keyed to "wave N cleared" never fire when waves overlap | minor | not started | no | `NEW 07`: every wave reward and the darkening arrive in `BP` and `play-live`, also when waves overlap | [ ] |
| <a id="i138"></a>#138 The quest giver's repeat line never moves on | minor | not started | no | `NEW 08`: after each stage the giver's repeat line names the current step, never an earlier one (`inspect.md` dialogue, `play-live`) | [ ] |
| <a id="i145"></a>#145 Region banners repeat the region's name | polish | not started | no | `NEW 06`, `NEW 07`: no region banner starts with the region's own name and a colon (`inspect.md` text dump) | [ ] |

## Stream F (gallery, job record, progress), 4 issues

| Issue | Sev | State | In Milestone 1 | What to see after the deploy | Done |
|---|---|---|---|---|---|
| <a id="i47"></a>#47 A failed job says only "Something went wrong"; a cut game keeps no build record | major | fixed on integration at `2d6edb11` | yes `2d6edb11` | Every round B job has a build record (DynamoDB item `build#<jobId>`, `docs/OPERATIONS.md`); a failed job (if any, e.g. `NEW 03`) shows a plain reason on the progress screen and its record has the ladder | [ ] |
| <a id="i48"></a>#48 Job.changes says what a mission is now, not what was lost | major | part fixed on integration at `a34e3a11` (Milestone 1); K's part, the mission-stage sentence, fixed on `-openworld` at `aae9d3e9`, Milestone 2 (`f31f86e1`, `4e6b9232`). The base-seam check `b1f2fdee` (`changes.base.test.ts`, stream F, `-gallery`) is not in `065061ef` | part `a34e3a11` | `NEW 05`, `NEW 06`, `NEW 07`: when the ladder ran, `job.json` changes name the locks opened, the places' lost parts, cut cast, an eased boss and renames; an untouched game has no lines | [ ] |
| <a id="i112"></a>#112 The progress list shows "Writing, casting and painting" running during playtesting | polish | fixed on integration at `694f5d84` | yes `694f5d84` | Any `NEW`: `timeline.jsonl` shows `fill` done before the first `verify`, and no stage left running at publish | [ ] |
| <a id="i113"></a>#113 While the plan is written the progress screen shows 5% and every stage pending | polish | fixed on integration at `ae241ad2` | yes `ae241ad2` | `NEW 01` (plan review with a change): `timeline.jsonl` shows the design stage running with "Writing the plan" and "Revising the plan with your change" | [ ] |
| <a id="f-pages"></a>(stream F) The gallery pages: 24 a page, "Older games" and "Newest games" | (check) | in Milestone 1 (stream F's notes: `GET /api/games?limit=n&before=t` returns `next` while older games exist; the gallery shows 24 a page; checked in a browser on 52 games over three pages, none twice), commit `18a05a80` | yes `18a05a80` | After round B: open `/gallery` and walk "Older games" to the last page; every round B game that ended `done` appears exactly once, newest first by first publish; a revised game does not move. Note the page count | [ ] |

## Stream D (controls and promises), 4 issues

| Issue | Sev | State | In Milestone 1 | What to see after the deploy | Done |
|---|---|---|---|---|---|
| <a id="i49"></a>#49 Games ship with verify errors: failed checklist lines relabelled warnings | major | fixed on integration at `90647ec`, `96b6384`, prompt half `0185d05f` | yes `90647ec`, `96b6384`, `0185d05f` | `NEW 04`, `NEW 05`, `NEW 08`: no `checklist.fail` relabelled; every unmet line is an error in the shipped report and a "You asked for ...; the game has ..." line in `job.json` changes; no "Cut to make the game playable: No fighting" double negative | [ ] |
| <a id="i50"></a>#50 Text promises what the game lacks | major | not started | no | `NEW 01`, `NEW 02`, `NEW 04`, `NEW 06`, `NEW 07`, `NEW 08`: no "gives you"/"take this" without a gift, no "defeat X" without a defeat stage, no banner naming an enemy kind not placed there (`inspect.md`) | [ ] |
| <a id="i114"></a>#114 verify's flag.unused is false for flags read by barks and endings | polish | fixed on integration at `098fa631` | yes `098fa631` | `IN cannery-row`: no `flag.unused` for flags read by barks or endings | [ ] |
| <a id="i115"></a>#115 verify false alarms: "Tame" not a verb, a shop unaffordable in a rich game | polish | not started | no | `IN sky-shepherd`: no `no_verb` for "Tame ..." and no `shop_unaffordable` when mission rewards pay the currency | [ ] |

## Stream G (difficulty), 9 issues

| Issue | Sev | State | In Milestone 1 | What to see after the deploy | Done |
|---|---|---|---|---|---|
| <a id="i51"></a>#51 A game asked to be tough plays gentle | major | part: Milestone 1 has the human stage with a window per difficulty for regional games (`02f19117`, `41233739`). On `-difficulty` at `fa5be1e4` (Milestone 2, not in Milestone 1): balance checked both ways (`human.boss_hard`, `human.boss_trivial`) with that difficulty's player, the open-world pass (`31d0019c` and after), ; the creator's line saying when a fight was made easier than written (`d4549768`) is in Milestone 1. Not closable by this fix for Fog and Rye (G): the player heals through the fight; needs the hard floor planned for Milestone 2. Leave open | part `02f19117`, `41233739`, `d4549768` | `NEW 05` (tough): the bundle's `human` record names the practised profile and the owl is usually won at the second try or later. `NEW 02` (tough), stream G's wording, to record but not to close: made as tough, the practised profile's first-try share is at most 40%, the report does not say the fight was made easier than written, and a person loses at least once. G says Fog and Rye is NOT closable by this fix (the player heals through the fight; the hard floor is planned for Milestone 2): leave open. `NEW 10` (tough boss rush): same reading | [ ] |
| <a id="i52"></a>#52 Auto-balance shrinks the boss when minions do the damage, and ships when it misses | major | fixed on `-difficulty` at `fa5be1e4` (Milestone 2, not in Milestone 1) at `728cef79` (`<boss>.minions`, adds softened first, `human.boss_floor`) | no | `NEW 05` and `NEW 07`: the bundle's balance does not cut the boss below its own share while summons do the damage; no `balance.boss_window` warning shipped | [ ] |
| <a id="i53"></a>#53 A lost boss fight was answered by cutting every place | major | fixed on `-difficulty` at `fa5be1e4` (Milestone 2, not in Milestone 1) at `44e86bbf` (`bossFix` softens the boss's summons, `summonFix`, `bossFirst`) | no | `NEW 05`: with a boss-class failure only, no region is cut (`job.json` changes and the build record's ladder); the minions are fixed first | [ ] |
| <a id="i54"></a>#54 A boss the build's playthrough never fought ships unbalanced and unproven | major | built on `-difficulty` at `fa5be1e4` (Milestone 2, not in Milestone 1) at `413aa960` (`human.boss_unmet`), but one of its tests fails on the merged tree (G): not counted as fixed | no | `NEW 06`: every boss a quest names has a fight in the build record and a `human` entry in the bundle | [ ] |
| <a id="i86"></a>#86 Shop prices are not checked against what the game pays | minor | not started by name (G's human stage measures shop prices from one playthrough; not tied to this issue) | no | `NEW 06`: the Steel Quill (or the shop's prompt-named item) is affordable on the bot's run; `NEW 04`: no 60-penny item in an 11-penny game | [ ] |
| <a id="i100"></a>#100 No difficulty question for a story adventure; "no fighting" ships as standard | minor | fixed on integration at `238bbc8d` (difficulty always on the sheet, up front; G: done in Milestone 1) | yes `238bbc8d` | `NEW 08`: `intake.json` offers the difficulty question; `meta.difficulty` is `relaxed` as answered | [ ] |
| <a id="i116"></a>#116 "Bigger and bigger waves" are 3 to 7 enemies each | polish | not started | no | `NEW 07`: wave sizes in `BP` grow to the last wave and the brute kind is held back from the first waves | [ ] |
| <a id="i124"></a>#124 Tough is not tough: a "tough precision platformer" is won in 37 s with no death | major | open. Milestone 1: the regional window per difficulty, judged with that difficulty's player. On `-difficulty` at `fa5be1e4` (Milestone 2, not in Milestone 1): checked both ways (`human.boss_hard`, `human.boss_trivial`), `<boss>.minions` (#52). On the integration tip: the creator's line when a fight was made easier (`d4549768`) | part `02f19117`, `41233739`, `d4549768` | Done when (stream G): Tick Tock Climb re-made (`NEW 05`, tough) or republished as tough: a person who has played platformers (the `play-live.mjs` guide script) loses the owl fight at least once before winning, and the round B table at the end shows deaths above 0 and a boss fight of more than seconds; the same game made as relaxed is won at the first try by a newcomer. The bundle's `human` record names the practised profile with a first-try share of at most 40% | [ ] |
| <a id="i125"></a>#125 Each fall puts the Stag back to full health while the waves run on | major | not started | no | `NEW 07` (and `RP pumpkin-watch` after the fix): in `play-live`, fall during the Stag fight; on respawn the Stag keeps the damage it took (or the waves reset with it); the boss is won within the window after one forced fall | [ ] |

## Stream I (art), 10 issues

| Issue | Sev | State | In Milestone 1 | What to see after the deploy | Done |
|---|---|---|---|---|---|
| <a id="i55"></a>#55 The picker lets role and one shared word beat the look tags | major | fixed on integration at `daffa93d` (stream I merged at `fa570bab`, `ea00e016`) | yes `daffa93d` | `NEW 02`: patrolmen are police, the liquor crate a crate (`assets.json` / `inspect.md` asset table); `NEW 07`: the scarecrow is a scarecrow or flagged and generated; any wrong kind is flagged `kindMismatch`, never shipped as a match | [ ] |
| <a id="i56"></a>#56 The small asset-match model overrules a better offline match | major | fixed on integration at `daffa93d` (stream I merged at `fa570bab`, `ea00e016`) | yes `daffa93d` | `NEW 04`, `NEW 02`: no slot whose model pick scores under 60% of the offline pick; a wrong-kind slot keeps its flag and gets a sprite | [ ] |
| <a id="i57"></a>#57 Wrong species, sex or style | major | fixed on integration at `daffa93d` (stream I merged at `fa570bab`, `ea00e016`) | yes `daffa93d` | `NEW 04`: the sky-goat is not a person; `NEW 06`: scribes are human, Pell's sex follows its text; one proportion per cast (title-card and in-game screenshots) | [ ] |
| <a id="i58"></a>#58 Library gaps: no goat mount, scarecrow, crow, hotel interior, owlet | major | fixed on integration at `d13cadc4`, `924a1316`, `cb3740dc`, check `67056960` (stream I merged at `fa570bab`, `ea00e016`) | yes `d13cadc4`, `924a1316`, `cb3740dc`, check `67056960` | `NEW 04`: a goat mount drawn as a goat; `NEW 07`: scarecrow hero and crows; `NEW 08`: hotel lobby tiles; `NEW 05`: clockwork owlets (screenshots) | [ ] |
| <a id="i59"></a>#59 The tile set follows the wrong biome | major | fixed on integration at `00a7b0e7` (stream I merged at `fa570bab`, `ea00e016`). The base-seam check `497caf32` (`study-a-seam.test.ts`, stream I, `-art`) is not in `065061ef` | yes `00a7b0e7` | `NEW 05`: the clock's inside uses the `factory` set, no battlements; `NEW 08`: the hotel uses the `library` set, no cannons; `NEW 04`: no city roofs on fields (screenshots, asset table) | [ ] |
| <a id="i60"></a>#60 Object art comes only from the mechanic's role | major | fixed on integration at `00a7b0e7` (stream I merged at `fa570bab`, `ea00e016`). The base-seam check `497caf32` (`study-a-seam.test.ts`, stream I, `-art`) is not in `065061ef` | yes `00a7b0e7` | `NEW 07`: lantern pumpkins drawn as pumpkins; `NEW 06`: the bookcase is a bookcase on rollers or a block, never a squashed shelf | [ ] |
| <a id="i87"></a>#87 Vehicles: an unused picture beats the right kind; no police art for siren cars | minor | fixed on integration at `daffa93d` (stream I merged at `fa570bab`, `ea00e016`) | yes `daffa93d` | `NEW 01`: both hover-bikes are hover-bikes, law cars have police art; `NEW 11`: horses and stagecoaches are what they say | [ ] |
| <a id="i88"></a>#88 Projectiles use the shooter's tags | minor | fixed on integration at `00a7b0e7` (stream I merged at `fa570bab`, `ea00e016`) | yes `00a7b0e7` | `NEW 02`: revolvers fire bullets; `NEW 05`: the cog flies as a gear (asset table, screenshot of a shot) | [ ] |
| <a id="i89"></a>#89 A 1930s town gets modern cars and a vending machine | minor | fixed on integration at `00a7b0e7`, `d13cadc4`, `cb3740dc` (stream I merged at `fa570bab`, `ea00e016`) | yes `00a7b0e7`, `d13cadc4`, `cb3740dc` | `NEW 02`: period cars, street lamps, no hatchback, light-bar cruiser or vending machine (screenshots) | [ ] |
| <a id="i129"></a>#129 A landmark is drawn as a fire hydrant as tall as a house | minor | fixed on integration: the fix was already in stream I's Milestone 1 art and picker (184 point-of-interest buildings; `landmark:<id>` slots pick only from them); check `9785a509` (`study-a-coverage.test.ts`, describe "#129"). Not covered: two indoor landmarks still get small props (flagged poor) | part `9785a509` | `NEW 02`: no landmark slot resolves to a small prop (hydrant, bin, bench) in the asset table; the opening view shows no giant prop | [ ] |

## Stream B (visuals), 3 issues

| Issue | Sev | State | In Milestone 1 | What to see after the deploy | Done |
|---|---|---|---|---|---|
| <a id="i61"></a>#61 Image allowance unused or spent on minor sprites | major | fixed on integration at `43b344bd` | yes `43b344bd` | `NEW 02`, `NEW 04`, `NEW 05`, `NEW 06`, `NEW 07`: the whole allowance is spent, first on the hero and final boss when their picks are wrong-kind or poor (`assets.json` generated list) | [ ] |
| <a id="i62"></a>#62 One character, two looks | major | fixed on integration at `be433c0` | yes `be433c0` | `NEW 01`, `NEW 02`, `NEW 04`: a character who is an NPC and a boss has one asset id in both slots (asset table; screenshots of the talk and the fight) | [ ] |
| <a id="i63"></a>#63 The title card copies a wrong player sprite | major | fixed on integration at `009a0ff` | yes `009a0ff` | `NEW 06`, `NEW 07`, `NEW 08`: the title card's hero matches the in-game hero and the look tags (title card image vs a play screenshot) | [ ] |

## Stream C (mechanics), 5 issues

| Issue | Sev | State | In Milestone 1 | What to see after the deploy | Done |
|---|---|---|---|---|---|
| <a id="i90"></a>#90 "Drive to" for a goat you ride | minor | part fixed on integration at `4cbfe7e`; compile's default stage text and model dialogue still say "Drive to" | part `4cbfe7e` | `NEW 04`: mount stages say "Ride to" and "Get on" (guide lines in `BP`, tracker in `play-live`); `NEW 11`: horses ridden. Open part: no "Drive to" from an empty stage line | [ ] |
| <a id="i91"></a>#91 Riding a mount over a doorway takes the rider inside on foot | minor | fixed on integration at `021dda8` | yes `021dda8` | `NEW 04`: riding over a doorway keeps the rider outside and mounted; a race starting on a doorstep starts in the saddle (`play-live` from the race state) | [ ] |
| <a id="i130"></a>#130 The Revolver the story hands over has no rounds | minor | not started | no | `NEW 02`: a story-given gun has at least one magazine; firing it as the tutorial says works (`play-live`) | [ ] |
| <a id="i131"></a>#131 The Beer Truck is no faster than running | minor | not started | no | `NEW 02`: the slowest vehicle is clearly faster than sprinting; the timed crate run is driven in `BP` | [ ] |
| <a id="i139"></a>#139 In top view the player walks into the person they talk to | polish | not started | no | `NEW 08`, `NEW 06`: in `play-live` screenshots of a conversation the player and the person do not overlap | [ ] |

## Stream R (runtime: HUD, renderers, cards; owner to be named by the lead), 9 issues

| Issue | Sev | State | In Milestone 1 | What to see after the deploy | Done |
|---|---|---|---|---|---|
| <a id="i126"></a>#126 In a side-view boss fight the boss bar and caption cover the floor, hiding the player | major | not started | no | `NEW 05`: in every `play-live` boss screenshot the player is above the bottom HUD band | [ ] |
| <a id="i132"></a>#132 Leaving a building the 3D world stays black for seconds while the game runs on | minor | not started | no | `NEW 02`, `NEW 01`: after leaving an interior the first `play-live` frame shows the street, and the sim did not advance before it was drawn | [ ] |
| <a id="i133"></a>#133 The chest prompt shows an internal id | minor | not started | no | `NEW 07`: no interact prompt in `play-live` shows an id such as "o5" | [ ] |
| <a id="i134"></a>#134 The knockout card does not fit what happened | minor | not started | no | `NEW 08` (spikes) and `NEW 02` (an arrest): a death not caused by a fall does not say "You fell"; an arrest shows its own card | [ ] |
| <a id="i140"></a>#140 Open-world HUD boxes overlap or cut their text | polish | not started | no | `NEW 02`: `play-live`'s HUD overlap pass reports no two boxes intersecting and no overflowing text with a call, banner, toast and chip at once | [ ] |
| <a id="i141"></a>#141 The tracker cuts quest titles longer than about 30 letters | polish | not started | no | `NEW 07`: the tracker shows the whole quest title (`play-live` screenshot; overflow pass clean) | [ ] |
| <a id="i142"></a>#142 A large pale boss's white hit flash hides the player | polish | not started | no | `NEW 07`: in boss-fight screenshots the player and telegraphs draw above the boss and its flash | [ ] |
| <a id="i143"></a>#143 Fog is drawn as brown blobs over the camera | polish | not started | no | `NEW 02` in all three cameras: fog stays near the ground and never between camera and player | [ ] |
| <a id="i144"></a>#144 Interiors look like walled yards on a street; ordinary buildings have no minimap | polish | not started | no | `NEW 02`: an interior shows no ground beyond its walls and has a minimap | [ ] |

## Other live checks after the deploy (not issues)

| Check | Owner | State | In Milestone 1 | What to see after the deploy | Done |
|---|---|---|---|---|---|
| <a id="x-title-notice"></a>The title screen's play-data notice sits in the top band, never on the title's buttons | H (telemetry), with the lead | fixed: `cab7ff9f` (the notice sits in the band at the top of the stage); the controls flow's step with a save passes (the lead). A confirmation on the live site, not an open question | yes `cab7ff9f` | On the live play page, screenshots of the title screen with and without a save, at 1280x800 and at 1366x650 (four photographs): the notice is in the top band and covers no button or the title; "Continue" shows only with a save | [ ] |
| <a id="x-creator-bar"></a>The creator's bar on a 390 px wide phone | open (owner for the lead to name) | open: in a flow screenshot at 390 px the bar's items overlap: the game's name under a button, the difficulty label cut | no | On the live play page as the creator at 390x844: every item of the creator's bar is fully visible, nothing overlaps, the game's name and the difficulty label read whole (screenshot) | [ ] |

## Counts at collection (12:00 UTC, Milestone 1 tree `065061ef`)

| | Count | Issues |
|---|---|---|
| In Milestone 1 (`065061ef`), whole | 51 | see "Milestone 1 claims to fix" |
| In Milestone 1, in part | 14 | #39 #43 #45 #48 #51 #69 #83 #90 #97 #102 #120 #122 #124 #129 |
| Fixed or built on a stream branch, not in Milestone 1 | 10 | #42 #44 #52 #53 #54 #72 #73 #74 #75 #103 (G on `-difficulty` at `fa5be1e4`: #52 #53, #54 built but a test fails on the merged tree; K on `-openworld` at `aae9d3e9`: #42 #72 #73 #74 #75 #103, #44 in part) |
| In progress | 2 | #40 #110 |
| Not started | 35 | #50 #64 #70 #76 #77 #80 #81 #82 #85 #86 #95 #105 #106 #115 #116 #125 #126 #127 #128 #130 #131 #132 #133 #134 #135 #136 #137 #138 #139 #140 #141 #142 #143 #144 #145 |
| On `main` | 0 | |

## Issues filed after the Milestone 1 list was measured (#146 to #157)

All from round A's real-player passes; none has a fix yet, so none is in Milestone 1 (`065061ef`). They do not change the counts at the top except the total (124 issues).

| Issue | Owner | Severity | State | In Milestone 1 | What to see after a fix |
|---|---|---|---|---|---|
| <a id="i146"></a>#146 The rain-soaked orbital station is drawn as a dry red-brick old town under a blue sky | I | major | not started | no | Station streets (hull and module facades, metal decks, neon) for a station prompt; rain that reads as rain; a world asked to be night-time neon stays at night, or the day is a choice. |
| <a id="i147"></a>#147 Getting arrested completes "Lose the Spire Security": the escape stage passes and the crates are kept | K | minor | not started | no | An arrest during an escape stage fails it (or the mission: "You were caught: try again"), and contraband the stage is about is taken. |
| <a id="i148"></a>#148 In small interiors the chase camera faces a wall: the player is cut off, the person to talk to unseen | K | minor | not started | no | Indoors the chase camera pulls up and in so the room and the person are in view, or switches to overhead indoors. |
| <a id="i149"></a>#149 The tutorial's driving tip names the starting vehicle while the step asks to steal another | K | minor | not started | no | The driving tip names the vehicle the step asks for (or "a vehicle"). |
| <a id="i150"></a>#150 A companion offers his missions wherever he follows: "Pier Row Bounty" offered in the Tar Yards | K | minor | not started | no | A giver who is a companion offers his missions at his place (or the mission starts where he stands); a defeat stage names and points at its own spawns. |
| <a id="i151"></a>#151 Street events send the player into a district that is still locked: a trader "in the Tar Yards" in act 2 | K | minor | not started | no | Street events happen only where the player can go now; "selling a Revolver", or goods the player does not have. |
| <a id="i152"></a>#152 The finale is offered 180 m from where the mission before ends, by the Cannery gate the key already opens | K | minor | not started | no | The finale is offered where the player stands when the key is taken (a call from the giver, or a giver at the gate), or the walk back is part of the story. |
| <a id="i153"></a>#153 A companion's orders take the action keys: with Moss beside you the Drip Loft cannot be bought | C | minor | not started | no | The action the current story step names keeps the key the guide names; companion orders live in the left panel (or appear only when the player faces the companion and stands still). |
| <a id="i154"></a>#154 A key press meant for the last dialogue restarted the game from the end card: the first win was lost | C | minor | not started | no | A key held or pressed for a conversation never restarts the game; "Play again" needs a deliberate press after the card is fully shown (no default focus on a destructive button, or a key-up after the card appears). |
| <a id="i155"></a>#155 The end card covers the verdict in the tick it appears: only "You named Mr. Case closed." is read | L | minor | not started | no | The verdict line plays and is dismissed, then the end card, whose text says who was named and whether rightly. Either compile moves `win` after the dialogue closes, or the runtime holds the end card until the open dialogue is closed. |
| <a id="i156"></a>#156 The "!" job marker hangs over people with no job to offer: a companion, a giver with nothing left | K | polish | not started | no | The job marker only over someone with a mission to offer now. |
| <a id="i157"></a>#157 The weapon card says "No ammo needed" for the Fire Bottle, a counted throwable | C | polish | not started | no | "3 left" (or "Throws: 3") for counted throwables. |

## Round B: the difficulty asked for against the difficulty played

Issue #124 (stream G, "tough is not tough") and #51. One row per round B game, filled from the make run (`state.json`: the answer sent and what the sheet and the game card show) and from the real-player pass (`live/report.md`: deaths, sim time to the ending, boss fights and how long each lasted). A tough game finished without a fall, or a relaxed game the script cannot finish for falls, is a finding in that direction. "Stages dropped by the ladder" lists the stages `job.json` changes say were dropped as unplayed (stream K's stage rule, [row](#k-rule)); write "none" for a game with none and "n/a" for a regional game. On the Milestone 1 build the code is a warning and the ladder should drop nothing for it (but see the [rule row](#k-rule)), so write there the stages verify lists as unplayed (warnings), marked "(warn)".

| # | Game | Asked | On the sheet and card | Playtest line shown | Real player: deaths | Sim time to the end | Boss fights (seconds each) | Stages dropped by the ladder (from Job.changes) | Verdict |
|---|---|---|---|---|---|---|---|---|---|
| 01 | ringside-couriers | standard | | | | | | | |
| 02 | cannery-row | tough | | | | | | | |
| 03 | ice-shelf | standard | | | | | | | |
| 04 | sky-shepherd | relaxed | | | | | | | |
| 05 | clockwork-mouse | tough | | | | | | | |
| 06 | drowned-archive | standard | | | | | | | |
| 07 | pumpkin-watch | standard | | | | | | | |
| 08 | hotel-heron | relaxed | | | | | | | |
| 09 | tide-knight | relaxed | | | | | | | |
| 10 | kitchen-titans | tough | | | | | | | |
| 11 | dry-gulch | standard | | | | | | | |
| 12 | oasis-keepers | relaxed | | | | | | | |
| 13 | paper-fox | standard | | | | | | | |
| 14 | redline-canyon | standard | | | | | | | |
| 15 | last-ferry | tough | | | | | | | |

Round A, for comparison (same prompts 01 to 08): Tick Tock Climb, tough: 0 deaths, 37 s, boss 22 s (too easy). The other rows are filled as round A's real-player passes finish.
