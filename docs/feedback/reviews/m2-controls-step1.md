# Review: hand-in 05015cb1 (stream "controls", Milestone 2 step 1), against release a93d2e8e

Scope: `git diff a93d2e8e...05015cb1`. Read only (git, Read, Grep). Nothing was run. The diff includes the
merged commits fe974457, 90900a8f, 2c48d72d, 55ec6cf3, d97147e1 (#115), not only the fix commit 05015cb1.
Line numbers below are in the hand-in (`git show 05015cb1:<path>`).

## Summary

- The mechanic repair (`keepMechanicPromises`) cannot run with default settings. Its only caller is
  `refreshText`, and that call is behind `MECHANIC_REPAIR.on`, which nothing in production code sets.
- "Nothing in the shipped text changes" is **not literally true** for a default game. The #115 change in
  the same hand-in, `ENGINE_VERBS` in `startsWithVerb`, changes which stage lines the build replaces from
  templates, and which titles and stage lines go to the paid text repair. This happens on every build,
  outside the switch. Most survival open worlds and some regional games are affected (MAJOR 1).
- The text.promise_unkept warnings go nowhere that acts on them. Nothing rewrites, fails or refuses on
  them. They are stored on the report and on the reference card's `openCodes`.
- No test checks the switch's default value. The "is off by default" test sets the switch to false
  itself, so it still passes if the default is flipped to true (MINOR 1).
- Both known false cases from c864fda6 are still detected, now as warnings, and several new false
  positives are easy to build (section 3). The detectors are not fit to drive a repair yet.

---

## 1. Is the repair unreachable by default?

**Callers.** `keepMechanicPromises` has exactly one caller in production code:
`packages/pipeline/src/text/stale.ts:191`, `if (MECHANIC_REPAIR.on) rewrites.push(...keepMechanicPromises(...))`.
`refreshText` has exactly one caller: `packages/pipeline/src/stages/repair.ts:891` (`finishResult`). That
covers every path through the repair stage: run.ts, revise (revise/run.ts goes through the ladder and
`finishResult`), reverify and rebalance (rebalance.ts calls `runVerify` only, not refreshText), and the
server (server/src/pipeline/index.ts does not import it). I checked with `git grep` over packages/, apps/ and
scripts/.

**How `.on` can become true.**
- `packages/pipeline/src/text/mechanics.ts:79`: `export const MECHANIC_REPAIR = { on: false }`. It is a
  mutable exported object. No env variable, option or Run field reads into it.
- Only one file writes it: `packages/pipeline/src/text/mechanics.test.ts:28,29,32,38`
  (beforeAll true, afterAll false). Vitest isolates test files by default, and vitest.config.ts does not
  turn isolation off, so it cannot leak into other files. Nothing exports it from the
  `@gen/pipeline` index, so server and web cannot reach it.
- No other code path applies the hits: `dropUnkeptPromises` (stale.ts:208) reads `unkeptOpenings`, not
  mechanic hits. The text pass (text/pass.ts) works from `plainTextIssues` and `promiseLines` only.
- Verdict: unreachable by default. **Read and found sound.**

**Other changes to shipped text in this diff, outside the switch.**

### MAJOR 1: `ENGINE_VERBS` changes shipped text for default games (regional and open)
- `packages/verify/src/text.ts:323-333`. `startsWithVerb` now also accepts
  `ENGINE_VERBS` = the objective ids except choice and job, plus the vehicle `go` verbs, plus a hand list.
  Words newly accepted with `open=false`: **race, craft, tail, discover, tame, ride, make**. With
  `open=true`, the new words are **discover, tame**.
- Consumers that change output:
  - `packages/pipeline/src/text/templates.ts:414-416` (`enforcePlainText`, which runs in **every build**,
    stages/repair.ts:69, and again in refreshText at stale.ts:193). A stage line that does not start with a
    verb is replaced by `stepPhrase`. This call passes `open=false` even for open worlds. Before: survival
    stage lines such as "Make 8 planks" and "Craft a Stone Pick", and city lines such as "Race to …",
    "Ride to …" and "Tail Vesh …", were replaced by the engine's step phrase. Now the model's line ships
    unchanged. Line 415 checks only the verb, not whether the line names its target. So a model line like
    "Craft what you need" was templated before and now ships, unless the paid repair happens to fix it
    (plainTextIssues still flags the missing target at text.ts:455, but nothing in code rebuilds it).
    Lines starting with these words appear in many stored smoke results (`git grep -c` over
    packages/pipeline/smoke-results shows 4 to 45 such lines per open-world file), and they appear in the
    fixture open_sundered_vale.ts:336-394 ("Make 8 planks", …).
  - `text.ts:448,454` (`text.no_verb` in `plainTextIssues`). This decides which titles and stage lines go to
    the paid text repair (text/pass.ts `candidates`). Fewer no_verb hits means fewer rewrites, and the
    model request changes. A regional quest title that uses one of these words as a noun ("Tail of the
    Comet", "Race Day", "Tame Hearts") used to be flagged and rewritten; now it ships.
  - `text.ts:687` (`goneNames`). A cut quest whose title starts with discover or tame is no longer a stale
    name, so lines naming it are no longer rewritten.
  - `text.ts:615` (open-world `smallTalk`). A bark that starts with "Discover"/"Tame" and names something is
    now `text.small_talk`, and `dropSmallTalk` removes it. This is the reverse direction: a line that used
    to ship is now removed.
- Is it a bad change? Mostly it is an improvement, the #115 fix. But it contradicts "nothing in the shipped
  text changes", and it is a change to the default path that no recorded hash covers.
  `packages/pipeline/src/elements/identity.test.ts` is **not touched**. It fingerprints only two regional
  fixtures (side_emberwake, top_lanternfox), whose lines do not start with the new words, so it would not
  catch this. I am unsure whether the open-world stage text is visible to the player, or only the
  engine's instruction (CLAUDE.md says the HUD shows the engine's guide). Either way, the stored spec
  changes.
- To confirm: in `enforcePlainText`, compare a93d2e8e and 05015cb1 on `OPEN_FIXTURES.open_sundered_vale`.
  Count the stage lines whose text differs; expect the "Make …" stages to keep their text at 05015cb1 and
  to become `stepPhrase` output at a93d2e8e. Also run the identity test (expected to pass, which shows it
  does not cover this).

### NOTE: refreshText now builds the world on every regional finish
- `stale.ts:188` calls `shippedWorld(spec)` (`buildWorld`) without checking the switch, and
  `mechanicLeft` runs every detector (stale.ts:198). Text is not changed, but it costs a world build per
  `finishResult`, revise included. `mechanicLeft` is not wrapped in try/catch: a detector that throws on an
  odd stored spec now fails `finishResult`, where before the line was simply never read. I found no
  input that throws (the schema defaults cover what it reads), so this is low risk. Confirm by running
  `mechanicPromiseHits` over every stored smoke-result spec.

---

## 2. Where does a text.promise_unkept warning go?

Three sources put it in the report:
1. the static stage (`packages/verify/src/promises.ts:408-411`, no world);
2. the world stage (`packages/verify/src/dynamic/world.ts:181-185`, `worldEnemyHits`);
3. `refreshText`'s `left` (stale.ts:198 → repair.ts:899 `report.issues.push(...fresh.left)`), with the world.

Consumers, checked:
- Repair rounds: `blockingErrors` (repair.ts:144) and `blocking` (fixes.ts:31) take errors only. `openRepair`
  receives errors only (repair.ts:279, 371, 929). **Not acted on.**
- Text pass: `candidates` (text/pass.ts) uses `plainTextIssues` and `promiseLines`. **Not acted on.**
- `report.ok`: `verdict` and `openVerdict` (open-ladder.ts:55) use `blocking`. **Not acted on.**
- Revise: accept.ts:122 and run.ts:200 use `blocking`. **Not acted on.**
- Republish and reverify: rebalance.ts counts errors (line 177) and fixed issues (line 69). **Not acted on.**
- Creator-facing: nothing in apps/web or server/src renders warnings, and `run.notes` gets no mechanic
  line. **Not shown.**
- **Reference card**: `packages/pipeline/src/reference/card.ts:382-383` counts unfixed warnings per code
  into `outcome.openCodes` (top 12). The card stores the code, nothing else uses it, and the code already
  existed. NOTE.
- **Element proof** (only with elements switched on): `packages/pipeline/src/elements/proof.ts:43` fails an
  element on **any `text.*` issue on a `behaviors…` path**. The ability, enemy, effect and buy detectors read
  every readable text, behaviour text included. So a behaviour toast such as "You can now dash past it"
  (with dash a starting ability) or one naming an enemy kind the proof spec does not place now fails the
  element's proof. This is off the default path (Savant preset or PIPELINE_ELEMENTS=1 only). I am unsure
  whether any library element hits it; confirm by running the elements proof tests (design/elements).

### MINOR 2: the same hit is reported two or three times
- A static hit is in the report from the static stage **and** again in `left`, both on the same path
  (the static one may be on text that refreshText has since changed). A world-enemy hit is there from the
  world stage and again in `left`. Nothing acts on the count today except `openCodes` ordering, but step 2's
  "hits file" must deduplicate by path and sentence, or it will double-count. Confirm by counting
  `text.promise_unkept` in the report of the hotel-heron study spec run through `finishResult`.

---

## 3. The detectors (packages/verify/src/mechanics.ts)

All eight run on `readableText(spec)` (text.ts:701: every collected string except names, tags, title,
tone, brief and bible) or on item descriptions, one sentence at a time. Only the first hit per path and
sentence is kept (line 527-530).

### gift (lines 191, 211-235)
- Condition: the line is spoken by an NPC (`speakerOf`: a dialogue node not by player or narrator, a bark,
  or a `call` action). The sentence matches
  `GIFT = /\b(?:take (?:this|these)|here,? (?:take|have)|have (?:this|these)|(?:i|i'll|i will|i'd|i can|i'm going to|i am going to|then i|and i) give you|this is for you|here(?:'s| is) (?:a|an|the|your|my|some))\b/i`.
  The items named after the match (excluding currency) must **all** be outside `givenBy(npc)` (lines
  194-209: their dialogue, missions they give, quests with a talk or delivery to them, rules on their
  dialogue, interact or a flag they set, free shop rows), plus what the line's own quest gives.
- False positives (true sentences flagged):
  - A quest-giver's request: "Here's the deal: bring me the Iron Key." / "Here is your task: find the
    Sun Medallion." `here's the` / `here is your` match, and the item is one the player brings, not one
    the NPC gives.
  - Directions: "Take this road north to the Moon Lantern."
  - "I'll give you a hint: the Sun Key is under the bridge."
  - A reward paid by a rule on `quest_done` / `quest_stage` of that NPC's quest: "Bring me 5 Shells and
    I'll give you a Heart Charm." `givenBy` reads only dialogue_ended, interact and flag_set rules
    (line 206).
- Missed false promises: the same promise in third person or narration ("The smith will give you a
  sword", a quest description) has no speaker and is skipped (line 215).

### source (lines 238-294)
- Condition: an item description sentence with an `ACQUIRE` clause (line 238: "buy|find|get|take|… it",
  "gives it", "a gift from", "drops it", "it comes from", "bought/found/given…"). The sentence is split
  into clauses (line 241). It is flagged when (a) the player starts with the item and the sentence says
  "gives/gave/a gift … after" or "after your first", or "gives it/a gift from" with any person named
  (line 270), so it is replaced by "You start with it."; or (b) the clause names a person, boss, enemy or
  faction that is not a source, a place that is not a source place, or "in a chest" with no chest source.
- False positives:
  - **Start and also given later**: a healing item the player starts with 2 of, which an NPC also hands
    out: "Granny gives you more after each mission." Branch (a) runs before any check of whether Granny
    really gives it, and the sentence would be **replaced** by "You start with it." (a wrong rewrite if
    the repair were on).
  - **A person's name as the prefix of a place**: "Find it at Maggie's Diner", where the chest is at the
    landmark "Maggie's Diner". `people()` (line 72) accepts a unique first name followed by "'s"; Maggie is
    not a source, so wrongWho is non-empty and the sentence is flagged. The place check excludes it from
    wrongWhere (line 285), but wrongWho still holds it.
  - "Find it near the Old Mill" when the chest's region holds the Mill under a differently worded name:
    `same()` compares name forms only.

### kill (lines 296-316)
- Condition: an NPC whose name matches no boss or enemy name, and a sentence in a quest description,
  stage line, goal, intro, tagline, synopsis or dialogue matching
  `(kill|defeat|beat|slay|take down|take out|finish off|shoot|murder|fight|gun down)\s+(the\s+)?<full name>\b(?!'s)`.
- False positives:
  - **Races and contests**: "Beat Vince to the docks" (an open-world race), "Beat Granny at cards".
    "beat <NPC>" matches although a race objective exists.
  - **Negation or protection**: "Don't let the guards kill Lou Gatto." / "The bandits want to kill Mira;
    escort her home."
  - Another NPC's intent in the story: "Rico swears he will kill Mayor Hobbs." (a true line about the
    plot).
- Missed: "Kill the Mayor" when the NPC is "Mayor Hobbs" (the full name is required), and pronouns.

### ability (lines 318-353) (the detector behind both known false repairs)
- Condition: the sentence (not in item descriptions or upgrades) matches
  `LEARN = /\b(?:you (?:get|gain|learn|earn|unlock|receive|pick up)|(?:teach(?:es)?|show(?:s)?) you(?: how)?(?: to)?|learn(?:s)? (?:how )?to|you can now)\b/i`,
  and an ability word (id with `_` read as a space, plus optional s or ing) appears within
  `match length + 24` characters after it. The ability must be one the player **starts with**, or climb in
  an open world with no roofs or gate (`unusedAbility`).
- **Both known cases are still flagged** (as warnings):
  - "When you get to the docks, climb the crane and take it.": "you get" plus "climb" at 22 characters,
    inside the 31-character window.
  - "If you get spotted, sprint for the gate.": "you get" plus "sprint".
- More false positives:
  - **Ability ids that are also common nouns or verbs**: `light`, `vault`, `dash`, `stomp`, `glide`,
    `magnet`. "Once you get the lantern, light the fire" (light), "When you get inside the vault, grab the
    gold" (vault, X1 open worlds).
  - **"you can now" about something the player has**: "You can now climb onto the roofs of Old Town."
    after a tutorial step, with climb a starting ability.
  - **An item name containing an ability word**: "You get the Sneak Boots." / "You get the Climbing
    Pick." The comment at line 342 says "The item that grants it named in the same breath is a gift of
    the item, not a lesson", but **no code implements that exclusion**.
  - **About an NPC**: "Mira learns to climb faster than anyone." (`learn(?:s)? to`).
  - "Nobody teaches you to swim here; take the ferry." (`teaches you to`).
- Negation "You cannot swim, so take the bridge" is **not** flagged (no LEARN match). That is correct.
- Missed: "Press Shift to dash" when the player never gets dash (no LEARN phrase), and "you learn to
  double jump" for an ability nothing grants. The older check covers only the second.

### guard (lines 356-386)
- Condition: pylon objects with no defend stage, no `lose` rule, not in a boss, stage or rule ref, and not a
  prefix of a stage ref (`undefended`). The sentence matches
  `LOSS` (went dark, go out, fell/falls, smashed, destroyed, burn down, keep … safe/lit/alive, guard,
  protect, defend …) and names the pylon (a leading direction word is dropped from the name).
- False positives:
  - Lore: "The Old Pylons guard the valley." / "Snow fell on the Frost Pylon."
  - Negation: "Nothing can destroy the Moon Pylon; walk past it." (only an imperative opening
    smash/destroy/break is excused, line 379).
- Missed: everything that is not a pylon ("Protect the Lantern" on a torch object).

### enemy (lines 388-460, 519-523)
- Condition: enemy kinds whose name is 4 or more characters and contained in no NPC, boss or item name.
  Static: flagged if no region, minion, spawn, wave, faction or behaviour places it. With a world (world
  stage and `left`, regional games only): flagged also if the built world never places it, or if the line
  belongs to a region (its intro, an enter_region or enter_landmark rule text) and that region's world
  does not place it.
- False positives:
  - **A banner that warns about the next region**: Region A's intro "Beyond the gate, Ice Wraiths wait in
    the Frozen Hall." (Ice Wraiths are placed only in region B) is flagged by `notHere`.
  - Negation: "No Shadow Bats nest here; rest a while." / "The Bone Rats have fled the Mill."
  - Seed-dependent: an enemy the spec lists in a region at low weight, which this seed's generator
    happened not to place.
- Prefix names, the reverse case: enemy "Crow" together with item "Crow Feather" removes Crow from the
  check entirely (line 443), so true promises about crows are missed.

### effect (lines 462-490)
- Condition: an item description that matches `XP_CLAIM` (a verb plus "level bar", "experience", "xp" or
  "exp bar" within 30 characters, or a bare `\blevel bar\b`), or that says "cook it/them/this/these" when
  no recipe takes or makes the item. Other lines that match `XP_USE` ("to level up", "levels you up") and
  name an item are flagged too.
- False positives:
  - Negation: "Does not fill your level bar; sell it instead." (a bare "level bar" matches).
  - "Don't cook it; eat it raw." when no recipe cooks it.
  - "Defeat the Bone Rats to level up, then trade the Rat Tails to Tobb." This is an XP_USE line that
    names an item but gives experience for kills, which is true; any item named in the sentence is enough.
- Cooking: the sim's cooking is an ordinary recipe (sim/open/wild/needs.ts:13), so the recipe check is the
  right test.

### buy (lines 492-516)
- Condition: the sentence contains buy/buys/bought/purchase(d), and a (non-currency) item named within
  30 characters after buy, bought or purchase, or an item's own description says "buy it/them/more/one".
  Flagged when no shop sells the item at a price above 0, or when the line's own quest gives it and has no
  buy stage. Sentences naming a property are skipped.
- False positives:
  - Negation: "You can't buy a Moon Key; earn it from the Warden."
  - **About an NPC**: "The Mayor bought the Silver Bell years ago." (lore).
  - A conditional or alternative in a quest description: "Buy a Lantern from Tobb, or take the one this
    quest gives you." (freeHere, line 509).
- Missed: "Pick up a Lantern at the shop" (no buy word).

### Shared weaknesses (feed step 2)
- No detector understands negation, conditionals, or who the subject is (the player or an NPC).
- `people()` (line 66-74) matches a unique first name of 4 or more letters followed by anything but a
  capitalised word, so "Maggie's" counts as the person.
- The README (packages/verify/README.md:7) says "rewritten by the pipeline from the final game" and lists
  counts on 124 stored smoke results, but there is no measurement of precision. docs/PIPELINE.md:191
  still says promises about mechanics "are held to the shipped game too … in code" (MINOR 3: stale docs;
  the repair is off).

---

## 4. Verb vocabulary (packages/verify/src/text.ts)

- Removed: none. `OBJECTIVE_VERBS` and `OPEN_OBJECTIVE_VERBS` are unchanged; `ENGINE_VERBS` only adds.
- Added (see MAJOR 1): with `open=false`: race, craft, tail, discover, tame, ride, make. With `open=true`:
  discover, tame.
- Effects on a default game: fewer `text.no_verb` hits (fewer paid rewrites, fewer stage lines replaced by
  templates in every build); `goneNames` skips more quest titles; one more `text.small_talk` trigger in open
  worlds. All of these change shipped text without the repair.
- The comment at text.ts:319-320 says "a regional game never has these objectives, so the words only
  appear there as plain verbs". That is not true for "Tail", "Race" and "Tame", which are also nouns or
  adjectives in titles. MINOR, part of MAJOR 1.

---

## 5. No-fighting ladder test, stages and dynamic changes

- `packages/pipeline/src/stages/promises.test.ts`: test only. `ladder()` gains an optional `axes`
  argument (default `{}`); existing calls are unchanged. `play.regional` is monkeypatched and restored in
  `finally`. The `++calls >= 8` stub depends on the exact number of full runs before the third rung, so it
  is fragile and will break if the ladder adds a run, but it is not a product defect. **No behaviour
  change for games with fighting.**
- `packages/pipeline/src/stages/open-repair.ts:89-90`: `wild.tame_any` was added to CODE_TARGETS. It is a
  warning, and openRepair receives errors only, so it is never routed. No change.
- `packages/verify/src/open/wild.ts:126-127`: new warning `wild.tame_any`. Open worlds only; it adds a
  warning and does not change the verdict.
- `packages/verify/src/dynamic/world.ts:170-180, 195-215` (`openCurrency`, #115). **Loosened check (NOTE,
  warning only)**: for open worlds, `world.shop_unaffordable` (a warning) is now silenced when **any** side
  job exists (`jobs.length > 0`, line 209, even one unlocked only after the shop matters), when any
  creature drops the currency, or when any property has income. The finite ceiling becomes the **sum** of
  every give or spawn in the spec plus every mission's reward tier, regardless of order or choice
  branches, instead of a peak at the time of need. A real unaffordable price can therefore go unreported.
  Regional games are unchanged (`spec.open` gate, line 170). No verdict or repair reads this warning
  except the playtest's own `playtest.shop_unaffordable`, which is separate.
- `world.ts:181-185`: `worldEnemyHits` adds warnings in the world stage of regional games. Warning only.

---

## 6. Tests

### MINOR 1: no test fails if the repair is switched on by default
- `packages/pipeline/src/text/mechanics.test.ts:31-40` sets `MECHANIC_REPAIR.on = false` itself before
  checking. If someone changes mechanics.ts:79 to `{ on: true }`, every test in the repo still passes:
  this test forces false, the others force true, and identity.test.ts stops before `finishResult`. Also,
  the test compares only **hit counts** before and after (`after.length).toBe(before.length)`), not the
  text. Needed: `expect(MECHANIC_REPAIR.on).toBe(false)` at import time, before any beforeAll runs (or in
  a separate test file), and a check that `refreshText` leaves every text path of a study spec unchanged
  by mechanics, for example by comparing it with `refreshText` on a copy where `mechanicPromiseHits` is
  stubbed out, or by asserting that no rewrite line contains "(" plus a hit's why. I would treat this as
  required before step 2, since step 2 adds per-detector switches.
- Confirm: change mechanics.ts:79 to `true` locally and run `pnpm vitest run packages/pipeline/src/text`.
  Expected: everything still passes.

### Detector coverage (verify/src/mechanics.test.ts)
| detector | true positive | true negative |
|---|---|---|
| gift | yes (drowned-archive) | only "quiet on fixtures" (aggregate); no "NPC who does give it" case |
| source | yes | only fixtures; no case for an item that is both a starting item and given later |
| kill | yes (Lou Gatto) | only fixtures; no case for "beat X in a race" or an NPC who is also a boss |
| ability | yes | roofs case only; **the two known false cases from c864fda6 are not tests** (they would fail today) |
| guard | yes | defend-stage case (good) |
| enemy | yes (world) | porter-placed case (good) |
| effect | yes | none (no recipe-cooks-it negative, no negation) |
| buy | yes | none (no sold-item negative) |

The fixtures-are-quiet test (line 23-28) is a weak negative: the four fixtures contain few sentences of
these shapes. Gap: one negative per detector built from the false positives in section 3, starting with
the two known cases.

---

## Findings list

- **MAJOR 1**. `packages/verify/src/text.ts:323-333`, which reaches
  `packages/pipeline/src/text/templates.ts:415` in every build. `ENGINE_VERBS` changes shipped text for
  default games: open-world stage lines starting with Make, Craft, Race, Ride or Tail are no longer
  replaced by engine step phrases; regional titles with "Tail", "Race" or "Tame" as nouns are no longer
  flagged or rewritten; goneNames and small_talk shift. So "nothing in the shipped text changes" is false,
  and identity.test.ts (untouched, regional fixtures only) does not cover it. Confirm by diffing
  `enforcePlainText(open_sundered_vale)` between a93d2e8e and 05015cb1.
- **MINOR 1**. mechanics.test.ts:31-40: no test pins the default `MECHANIC_REPAIR.on === false`.
- **MINOR 2**. Duplicate text.promise_unkept issues (static stage, world stage, and `left`).
- **MINOR 3**. Stale docs: docs/PIPELINE.md:191 and packages/verify/README.md:7 describe the repair as
  running.
- **MINOR 4**. mechanics.ts:342: a comment claims an exclusion ("the item that grants it named in the
  same breath") that the code does not implement.
- **NOTE**. refreshText builds a world and runs every detector without try/catch on every finish
  (stale.ts:188,198).
- **NOTE**. The element proof (proof.ts:43) now fails on mechanic warnings on behaviour paths (elements
  path only; unsure whether any library element is hit).
- **NOTE**. openCurrency loosens world.shop_unaffordable for open worlds (any job means renewable; the
  sum replaces the peak). Warning only.
- **NOTE**. infra/ops-request.json in this diff requests `"republish": "all"`. The workflow comment says
  "all" is a check that never publishes, and only what changed in the file is acted on. A merge to main
  starts that check run.
- Detector false positives: section 3, for step 2. None of them changes shipped text while the switch is
  off.

No BLOCKER found.

## Read and found sound
- The repair switch and its single call site (stale.ts:188-199); `keepMechanicPromises` has no other caller.
- Every consumer of warnings: repair rounds, `verdict`/`openVerdict`, revise accept, rebalance and
  reverify, openRepair, web and server (none show warnings).
- `codes.ts` (text.promise_unkept stays a warning; wild.tame_any is a warning).
- The promises.test.ts ladder helper change (additive) and the open-repair CODE_TARGETS entry.
- `index.ts` exports (additive).

## Not read
- The contents of the study spec JSON files (only their headers), smoke-results, docs/feedback/*
  other than the two stream files, and infra/ops-plan.mjs.
- packages/verify/src/open/presence.ts (`openEnemies`), `forEachActionList` and `collectText` internals.
- `countWorld`'s `specFinite`/`placed` semantics (assumed from names) and whether `buildWorld` mutates
  its input.
- The sim side (whether open-world stage text is shown to the player).
- Element library proof tests.
