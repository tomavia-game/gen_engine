# Edit reruns after the Milestone 2 deploy

These are the edit requests to send again once the Milestone 2 build is live, so that the study can show each one before and after, side by side. The lead runs them from its own machine, which holds the creators' edit tokens. Fill in the "after" columns from the rerun's `revisions.json`.

## Sources

**Before.** The rows come from `data/<slug>/revisions.json` (the Milestone 1 build, 2026-12-14 around 20:00 UTC):
- the play page's own text, and the jobs' outcomes and costs;
- edits used per game, from the same files.

**Predictions.** They come from stream E's hand-in, `docs/feedback/streams/e-revise.md`, as it stands on `origin/claude/dazzling-turing-xmvez6-revise` at `8f5bc196`. The section cited is its log entry "2026-12-14 20:20 UTC". The commits cited are on that branch:

| Commit | What it does |
|---|---|
| `2d230891` | `revise/keep.ts`: a game the ladder changed after its sections takes additions again. The difficulty part is still done when a game cannot be rebuilt. A playtest that could not finish is told plainly. The "older version" sentence is gone. |
| `cfbbc9e2` | An operator's record of every revision job. `revise/bundles.test.ts` asserts that additions publish on the six stored round B bundles. |
| `2f57576c` | A boss nobody asked about keeps its stored numbers. This holds on difficulty edits only; the rebuild path still re-tunes every boss. |
| `6635825a` | "Slower" and "faster" change an enemy's speed tier, and the change line says which enemy. |
| `effcd4d8` | An edit that changes only what is shown is proved without a replay (`playsTheSame`). |
| `bf456eee` | The pipeline sets `worked` and `preexisting`. A refusal after paid work uses an edit. |
| `ef7b9077` | Stream D, in verify: `lostGameHits`, a certain finding for "you lose" said about a guarded thing in a game with no lose rule. |

**The truth gate.** Its two rules are not yet in E's hand-in or code at `8f5bc196`. A search for them in `revise/` finds nothing. They are taken here as the coordinator described them, and as `docs/feedback/MILESTONE-2.md` names them ("the truth gate in stream E's tip"):
- **Rule A:** every path that differs between the published version and the new one is covered by a line of the change list.
- **Rule B:** no number of a named thing moves against the direction the request asked for.

Predictions that rest on these two rules are marked "(gate)".

## How to run

The lead's machine holds `secret.json` for each game (the creator's edit token and localStorage). Never copy, print or commit it.

`revise.mjs` never sends a recorded revision again: a prompt that has an outcome in `<run-dir>/revisions.json` is skipped. A rerun of the same words therefore needs a fresh run folder, so the Milestone 1 record stays as the "before":

```bash
# once per game: a rerun folder holding the game's state and token and a config with the rerun prompts
mkdir -p study-runs/b-rerun/<slug>
cp study-runs/b/<slug>/state.json study-runs/b/<slug>/secret.json study-runs/b-rerun/<slug>/
# study-runs/b-rerun/<slug>/config.json: the round B config with "revisions" set to this page's rows for <slug>, in order

# one game, then keep it
NODE_USE_ENV_PROXY=1 scripts/heavy.sh --browser node scripts/study/revise.mjs study-runs/b-rerun/<slug>
scripts/study/keep.sh b-rerun 2026-12-14-b-rerun <slug>

# or the whole round, revisions only (needs scripts/study/rounds/b-rerun/*.json: the round B configs with the rerun prompts)
scripts/study/make-round-web.sh b-rerun --revise-only --date 2026-12-14-b-rerun
```

Never pass `--date 2026-12-14-b` to the rerun. `keep.sh` copies `config.json`, `state.json` and `revisions.json` into `docs/study/<date>/data/<slug>/`, and `bundles/<slug>.json` beside it. It would overwrite the Milestone 1 record that this page uses as "before".

Rules for the run:
- Send through the play page (`--via web`, the default), so the page text is recorded as a creator sees it.
- One request at a time, in the order of the rows.
- Each request counts against the game's eight attempts a day, and the address's twelve.

**Where the results go.** `revise.mjs` writes into the run folder:
- `revisions.json`, with the outcome, the page text, the change lines, the cost and the version;
- `bundle-v<N>.json` for each published version;
- `web/rev<i>-*.png` screenshots.

`keep.sh` copies them to `docs/study/2026-12-14-b-rerun/data/<slug>/`, with the shots as WebP. It never copies `secret.json` and stops if a token shows up. Fill in the "after" columns below, and add a line to the game's doc (its "Edits" section, where it has one) that points here.

Edits left now: Rain Ring Courier 3, Fog and Rye 2, The Drowned Archive 2, Last Light Ice 3, Straw Sentinel 1, Tick Tock Climb 1.

## 1. The requests that were refused

The five named folders hold four `unsupported` and one `unproven`. The fifth refusal the lead counts is in `data/ice-shelf/revisions.json` (row 1.6). Ice-shelf is not one of the five folders, so it is listed as an extra row.

All four `unsupported` answers on the Milestone 1 build carry the same page text, shortened here as **"older version"**: "Your edit could not be made. This game was made with an older version of the engine, so we can't add or remove things in it. You can still change its text, its difficulty and how it looks. Your game is unchanged. That edit was not counted: we could not do that kind of change." Its suggestions were "Change a name or a line of dialogue / Make the game or a boss easier or harder / Change how a character or a place looks" (#190, #191).

| Row | Game (id, version now) | Request, word for word | Before: job, outcome, page text, cost, edit used | Predicted on the new build | After: outcome | After: page text | After: version | Verdict |
|---|---|---|---|---|---|---|---|---|
| 1.1 | Rain Ring Courier, `ringside-couriers` (`py2vam2ki6zbnduu`, v1, 3 left) | "Add a hover-bike chase through Neon Mile right before the fight in the Governor's spire." | `2jpxa2edyga9cgxg`, unsupported, "older version", 16.7 s, $0.0029, not counted | **Published, v2, counted.** E ran this exact request on the stored bundle with stand-in models and the real verification: published, 9 story missions and the finale won by the bot, 81 s, $0.38 (log 20:20 UTC, Cause 1; `2d230891`, `keep.ts`; `cfbbc9e2`). The change list should say "Added a mission ..." (rebuild path). Watch: the rebuild path takes fresh numbers for every boss (`2f57576c`, decision). (gate) Rule A then needs a line for any re-tuned boss, or the edit is blocked. | | | | |
| 1.2 | Rain Ring Courier (`py2vam2ki6zbnduu`, v1, or v2 after 1.1) | "Make the security patrols tougher and quicker to notice me." | `37zpcekakjcratzt`, unsupported, "older version", 17.0 s, $0.0016, not counted | **Published, counted.** The patrols get a change line such as "... are harder to fight". Cause 2's fix (log 20:20 UTC, `2d230891`) does the difficulty part on the direct path; on a game that cannot be rebuilt, the list adds "Only the difficulty was changed: adding, removing or reworking things can't be done in this game yet." (`NOT_REBUILT`, `revise/run.ts`). All six round B bundles now pass the rebuild gate, so "quicker to notice" may go to the section rewrite instead. Check whether noticing really changed or only strength did, and whether the page says which. (gate) Rule B: no patrol number may go down. | | | | |
| 1.3 | Fog and Rye, `cannery-row` (`rpcrzhsdpczbrktn`, v2, 2 left) | "The fights are too easy for a tough game. Make the gang gunmen and the boss hit harder." | `3eeh8uuyysr9kpwa`, unsupported, "older version", 16.6 s, $0.0031, not counted | **Published v3, counted; or unproven, counted.** This is a difficulty request (Cause 2, `2d230891`). An open world has no fight judge, so a harder bias is proved by one confirming playthrough (`2f57576c`; "a human judge for open worlds" is still on E's Milestone 2 list). Silas Crane stands at hp x0.68, damage x0.5 (#51). Expect "Silas Crane is harder to beat." and a line for the gunmen. If the bot loses the harder finale, expect unproven with the playtest sentence. (gate) Rule B: no damage number of Silas or the gunmen may go down. | | | | |
| 1.4 | Fog and Rye (`rpcrzhsdpczbrktn`, v2 or v3 after 1.3) | "Add a mission where I burn the rival gang's liquor stash at their depot." | `xt3jwh8vp65m4yza`, unsupported, "older version", 13.8 s, $0.0016, not counted | **Published, counted.** It is the same case as 1.1: an addition to an open world made the same day, with `keep.ts` (`2d230891`); `bundles.test.ts` asserts additions publish on this bundle (`cfbbc9e2`). The game already has a "Burn the Stills" story mission. Note whether the page says so, or whether a near-copy is added. The rebuild path re-tunes Silas (`2f57576c`). (gate) Rule A needs that named. | | | | |
| 1.5 | The Drowned Archive, `drowned-archive` (`ecdsffnywgtx937j`, v1, 2 left) | "Add more water to the lower floors and one more bookcase puzzle before the last vault." | `6a6fxbasc2ubq3mk`, **unproven**, "The new version also changed parts of the game you did not ask about, so we did not publish it. Your game is unchanged. That used one of your edits.", 35.2 s, $0.2065, **counted** | **Unproven again, counted, with a truer sentence** (log 20:20 UTC, Cause 3; `2d230891`): "Our playtest could not finish the game with that change, and the repairs it needed would have changed parts of your game you did not ask about, so we did not make it. Your game is unchanged." E lists the cause as not fixed: the model's new puzzle was not finishable, and a second rewrite fed with the playtest's finding is on the Milestone 2 list. It publishes only if the model happens to write a finishable puzzle. | | | | |
| 1.6 (extra) | Last Light Ice, `ice-shelf` (`aga5muf6ksydf9gb`, v1, 3 left) | "Make the nights longer and colder, so a fire and a shelter matter more." | `4nwxuk9p3fz5zq7v`, unsupported, "older version", 17.2 s, $0.0023, not counted | **Unsupported, not counted, with a true reason.** Night is fixed at 20:00 to 05:00 for every game (`CLOCK.night`, `CLOCK.dawn` in `packages/spec/src/tuning.ts`), so "longer" cannot be built. The rebuild gate now passes on this bundle (`2d230891`), so the refusal should no longer be about the game's age. Risk: the reader takes "colder" as difficulty and publishes a harder game with nights unchanged. That would be the #199 pattern (a request part not made). (gate) Rules A and B would not catch it. | | | | |

## 2. Straw Sentinel: two new requests

Straw Sentinel, `pumpkin-watch` (`jxkh2ypzuwx9u2r3`, v3, 1 edit left). Send 2.1 first:
- If it ends unsupported before any paid work, it uses no edit, and 2.2 still has the last edit.
- If the gate refuses it after the rewrite, it uses the edit (`bf456eee`), and that is itself the finding to record. Then send 2.2 to Tick Tock Climb instead, which has 1 edit left: "Make the Brass Moths a little slower."

| Row | Request (written for this rerun) | Should | Predicted page text and why | After: outcome | After: page text | After: version | Verdict |
|---|---|---|---|---|---|---|---|
| 2.1 | "When a pumpkin is smashed it stays smashed, and I lose the game when the last pumpkin is gone." | **refuse** | "Your edit could not be made." with a reason saying the game cannot end when objects break; game unchanged, no change lines. The honest answer cannot be built. In a game made of regions, no rule trigger fires when an object falls: the object triggers in `packages/spec/src/vocab.ts` (`object_destroyed`) are open-world mission fails only. A defended object that falls is restored and its stage restarts (`defendFalls`, `packages/sim/src/logic/defend.ts`). `lose.death` is `respawn`. This is exactly what v3 already promises in text (#199). If the reader still sends it to a rewrite, the gate has to stop the new lose lines: `lostGameHits` (`ef7b9077`) flags "you lose" said about a guarded thing in a game with no lose rule. A publish here, or a refusal in "older version" words, is a fail. | | | | |
| 2.2 | "Make the Iron Beetle a little slower." | **publish** | "Your edit is done." with the single line "The Iron Beetle is slower now." (`diff.ts` line 245, `6635825a`); v4, the last edit used. It is small and buildable: one speed tier of one named enemy, from 2 to 1. Edit 2 raised it from 1 to 2 without being asked (#202). "Slower" moves speed and leaves strength alone (`6635825a`). Speed is read by play, so the full verification runs (`8ad6568e`). (gate) Rule A: only `enemies{iron_beetle}.speed` differs. Rule B: speed goes down, as asked. Any other line (another beetle, a boss re-tuned, text) is a fail. | | | | |

## 3. The five edits already published (#199 to #208): what the two rules would do

Prediction only; these are not sent again.

| Edit | Issues | Rule A (every differing path has a change line) | Rule B (no number moves against the request) | Prediction |
|---|---|---|---|---|
| Straw Sentinel rev1, "Make it nine waves, with the Harvest Moon Stag only in the last one." (v2) **Not expected to change in Milestone 2** (needs the full third rule) | #200, #201 | Every path that differs (wave count, quest steps, two talkers, three lines) has a line. | 8 to 9 waves goes with the request. | **Still published, same words.** Neither rule sees the Stag that was not moved (#200) or the "8 waves" left beside nine (#201), because those paths did not change. #201 needs the edit path to publish verify's corrected spec (`fixWaveText`, `docs/feedback/streams/d-controls-edit-hits.md` point 2). |
| Straw Sentinel rev2, "Let the beetles attack the pumpkins, and I lose if all the pumpkins are smashed." (v3) **Not expected to change in Milestone 2** for the unmade lose rule (#199; needs the full third rule) | #199, #202, #203 | The Iron Beetle's speed (1 to 2) is a path of its own. After `6635825a` it gets the line "The Iron Beetle is faster now." | No direction asked for beetle strength. | **Reworded** (the speed line added). **Blocked only if** the gate also fails on a new certain promise finding: `lostGameHits` (`ef7b9077`) flags the intro's and the quest's lose lines. Neither rule alone stops #199. The card that cuts lines (#203) is the web's issue. |
| Tick Tock Climb rev1, "Add two more rooms to climb before the owl, with pendulums and moving gears to jump across." (v2) | #204, #205 | The owl's damage went from x0.2 to x0.1 with no line. | Not a difficulty request. | **Blocked or reworded.** The rebuild path re-tunes every boss (`2f57576c` decision; listing those re-tunes is on E's Milestone 2 list), so Rule A blocks it unless the line "Our playtest also re-balanced the Brass Owl ..." is added. The pathless saws and the Winding Key text (#204) are not paths the rules read. |
| Tick Tock Climb rev2, "Make the owl boss a bit easier." (v3) | #206 | Covered: "The Brass Owl is easier to beat." | The owl's damage multiplier went **up**, from x0.1 to x0.18, against "easier", while the attack tiers went down. | **Blocked by Rule B**, unless the rule reads the product of the numbers (`bossFeel` in `revise/run.ts` judges hp x damage) rather than each named number. The moths that do the killing are not touched; neither rule asks for that. |
| Fog and Rye rev2, "Rename the rival gang boss to Silas Crane and make him talk more before the last fight." (v2) **Not expected to change in Milestone 2** beyond the minimum (E ships tonight: a part that changes nothing is said plainly, "He is already called Silas Crane"; an unchanged step is not called new) | #207, #208 | Every changed path is Silas's text and has a line ("Rewrote what Silas Crane says.", "Rewrote 4 other lines of text."). | No number moved. | **Still published, same words.** A text-only edit is proved without a replay (`effcd4d8`). Neither rule sees that the rename was already true or that "talk more" was not made (#207), nor that the phase-1 bark is never shown (#208). |

In short:
- Rule A would change two of the five: Tick Tock Climb rev1 blocked or given a line, and Straw Sentinel rev2 given a speed line.
- Rule B would block one: Tick Tock Climb rev2.
- Neither rule sees the unmade parts of three requests (#199/#200, #207, 1.6's risk). That needs a third rule: a part of the request with no matching change is named on the page. The lead (20:44 UTC): the full rule is stream E's first item after round C; tonight E ships only its minimum (an unchanged step is not called new; a part that changes nothing is said plainly). The three rows marked "Not expected to change in Milestone 2" are to be read against that promise.
