# Root causes of the study's issues

One entry per GitHub issue of the playthrough study that began on 2026-12-14 (label `study-2026-12-14`), written by the stream that fixed it. Stream J owns this file's shape and checks every entry in round C by replaying the game that showed the defect. The games and their docs are in [2026-12-14/](2026-12-14/); the harness is described in [README.md](README.md).

An entry is complete only when all six lines are filled. "Check" must be something a machine runs that **fails on the old behaviour**: a test (file and name), a verify code, or a compile repair with its test. A fix without one is not done.

## Shape of an entry

```
### #<issue number>: <the issue's title>
- **Seen in:** <game slug(s)>, round <A|B>; severity <blocker|major|minor|polish>; area <package>
- **Symptom:** what the player saw, in one or two sentences.
- **Root cause:** the real cause in the code or the prompt, with file and function. Not the nearest symptom: say why the thing that should have stopped it (a verify check, a bot, a compile repair, a test) did not.
- **Fix:** what changed, with the commit.
- **Check:** the test, verify code or repair that now fails on the old behaviour, and where it lives.
- **Round C:** <filled by stream J: the replay or the regenerated game, and whether the defect is gone>
```

Group entries under the area headings below, in issue order. An issue that stays open gets an entry too, with "Fix: none" and the reason.

## pipeline

### #65: the text pass cuts sentences at "Mr."
- **Seen in:** hotel-heron, round A; severity major; area pipeline
- **Symptom:** Pearls in the Snow's goal became "Decide what to do.", the quest title "Find the Ledger Page at the Room of Mr.", the win text "You accused Mr. Mrs. Hale can finally sleep, and the hotel is safe." and the end card "You named Mr. Case closed."
- **Root cause:** five copies of a naive splitter, `t.split(/(?<=[.!?])\s+/)`, in `packages/pipeline/src/text/stale.ts` (`dropStale`), `text/final.ts`, `text/templates.ts` (`trimToSentences`, `itemEffect`), `stages/consistency.ts` and `packages/verify/src/text.ts` (plus a third shape in `verify/src/open/consistency.ts` and `openings.ts`) ended a sentence after every full stop, so dropping the sentence that named a lost item took the name after "Mr." with it. `clip()` in `packages/pipeline/src/util/text.ts` cut at the last space and could end on "Mr." or "of"; `goalTemplate` turned a closing `choice` stage into "Decide what to do" with no object. `plainTextIssues` checks length, filler and verbs, not cut sentences, so nothing caught it.
- **Fix:** one shared splitter and clipper in `@gen/spec` (`packages/spec/src/sentences.ts`: `splitSentences`, `firstSentence`, `clipText`, `endsCutOff`; additive) that knows titles (Mr. Mrs. Ms. Dr. St. Prof. Capt. Sgt. Lt. Col. Gen. vs. e.g. i.e.), soft abbreviations (Jr. Sr. etc. No.), initials, decimals and ellipses before lower case; every splitter site above uses it; `clip` delegates to `clipText` and drops trailing titles, articles and prepositions; `questTitleTemplate` drops the place rather than cut it; a choice step names the person you choose with ("Talk to Mr. Bram in the Dining Room and choose") and `goalTemplate` leads with the last real task before a closing choice. Commit "text: one sentence splitter that knows titles (#65)" on l-w4.
- **Check:** `packages/spec/src/sentences.test.ts` ("does not end a sentence at a title (hotel-heron, #65)", "never ends a clipped quest title on a title or a preposition") and `packages/pipeline/src/text/sentences.test.ts` (dropStale on the win text, the hotel bundle's goal and quest title templates); all fail on the old splitter, `clip` and `goalTemplate`.
- **Round C:**

### #93: model strings clipped mid-sentence
- **Seen in:** ringside-couriers, cannery-row, clockwork-mouse, ice-shelf, round A; severity minor; area pipeline
- **Symptom:** the design sheet's summary, `meta.tone`, the plan pitch and a dialogue choice ended mid-phrase: "...to restore the", "...small kindnesses against a", "...works to be the only one who", "Give it to Sal (his crew fights beside you in the Cannery, he takes half the".
- **Root cause:** `clip()` in `packages/pipeline/src/util/text.ts` cut at the last space before the limit, whatever was left (intake summary 200, `meta.tone` 80 in `compile/compile.ts`, plan pitch 400 in `plan.ts`, choice labels 80 in `normDialogue`). `plainTextIssues` had no check for a line ending mid-phrase, so nothing flagged it.
- **Fix:** `clip` delegates to `clipText` (`packages/spec/src/sentences.ts`, shared with #65): whole sentences when they fit, else the last clause boundary (comma, semicolon, colon, dash, bracket) in the second half, else the last whole word, then trailing articles, prepositions, conjunctions, possessives and titles are dropped and an unclosed bracket is dropped or closed; choice labels clip with `{ clause: true }` (first useful clause). New warn code `text.cut_off` in `plainTextIssues` (goal, intro, quest titles, win and lose text, dialogue lines and choices); the template step rebuilds a cut goal from the win condition and a cut quest title from its stages. Schema limits and prompts unchanged; the identity hashes held. Commit "text: clip model strings at a sentence or clause, flag cut lines (#93)" on l-w4.
- **Check:** `packages/pipeline/src/text/sentences.test.ts` ("clip ends on a sentence or a whole phrase, never a dangling word": the study's tones with endings restored, the pitch, the choice label), `packages/spec/src/sentences.test.ts` ("does not leave a dangling article..."), `packages/verify/src/text.test.ts` ("flags a goal, title, win text or choice that ends mid-phrase, and nothing in the fixtures"). All fail on the old `clip` and the old checks.
- **Round C:**

### #107: `renameProtected` turned "Harvest Moon Stag" into "Thiadoth Vetreir Stag"
- **Seen in:** pumpkin-watch, round A; severity minor; area pipeline
- **Symptom:** Straw Sentinel's boss, the prompt's "Harvest Moon Stag", was called "Thiadoth Vetreir Stag" in the goal, intro, banners and tracker.
- **Root cause:** "Harvest Moon" is in `CASE_SENSITIVE_NAMES` (`packages/design/src/names.ts`), which matches any title-case occurrence, including inside a longer descriptive name; `renameProtected` (`packages/pipeline/src/protected.ts`) then replaced each word with invented syllables (`inventName`) whatever the name. Nothing distinguished a title that is also an ordinary phrase from a distinctive name, and the rename is only logged as info.
- **Fix:** `COMMON_PHRASE_NAMES` in `names.ts` marks the most ordinary titles (Harvest Moon, Monument Valley, Far Cry, Sleeping Dogs, ...) with a plain stand-in ("Autumn Moon"). `findProtectedNames` reports them only where they stand as a name of their own (`standsAlone`: not joined by a space to a capitalised word before or after), so "Harvest Moon Stag" and "the Great Harvest Moon Fair" pass and "a game like Harvest Moon" does not; `renameProtected` and `scrubText` replace only those standalone occurrences, with the stand-in. Distinctive names (all of `PROTECTED_NAMES` and the rest of `CASE_SENSITIVE_NAMES`) are still found and renamed inside longer names. The verify text check uses the same finder, so it agrees with the renamer. Commit "names: ordinary-phrase titles are protected only as a name of their own (#107)" on l-w4.
- **Check:** `packages/design/src/names.test.ts` ("protects an ordinary-phrase title only where it stands as a name of its own (#107)") and `packages/pipeline/src/units.test.ts` ("leaves an ordinary-phrase title inside a longer name and gives it a plain stand-in alone (#107)", which also runs the finder over the renamer's output). Both fail on the old matcher and renamer.
- **Round C:**

### #118: after a big cut the briefing repeats the goal three times
- **Seen in:** clockwork-mouse, round A; severity polish; area pipeline
- **Symptom:** Tick Tock Climb's goal and both intro lines were the same sentence, "Defeat the Brass Owl in Clock Face."
- **Root cause:** `refreshText` with `restructured` (`packages/pipeline/src/text/stale.ts`), its empty-intro fallback and `fallback` for `text.intro[0]` set the intro to `[goalTemplate, firstStep]`; the briefing shows the goal above the intro, so line one always repeated it, and with a one-stage main quest the first step is the goal too. `plainTextIssues` checks each line alone.
- **Fix:** `briefingIntro(spec)` builds one intro line that differs from the goal: the first step, else where the game starts ("Start in the Clock Face."); all three sites use it, and `refreshText` now drops any intro line that repeats the goal or an earlier line (falling back to `briefingIntro`). Commit "text: the briefing never repeats the goal (#118)" on l-w4.
- **Check:** `packages/pipeline/src/text/sentences.test.ts`, "briefing after a rebuilt main quest (#118)" on the clockwork-mouse bundle; fails on the old `refreshText`.
- **Round C:**

### #120: small text faults in Pearls in the Snow (two toasts for one lie, ...)
- **Seen in:** hotel-heron, round A; severity polish; area pipeline
- **Symptom:** "Lady Vane lied. Her door is open." and "Lady Vane's lie is broken. Her room is open." in the same tick; also an "Accuse Altar" that is not there, a "Gather all six guests" banner with one guest present, "Talk to Mrs. Hale at the Front Desk" 17 tiles from her, "Accuse Mr. Bram" said to Mr. Bram.
- **Root cause (fixed part):** a stage's `then` and a rule `on: quest_stage` for the same stage (1-based `n`) both carried a toast; the model wrote both and nothing compares feedback across the stage and the rules. `plainTextIssues` checks each line alone.
- **Fix:** new warn code `text.double_toast` (`doubleToasts` in `packages/verify/src/text.ts`); the template step (`enforcePlainText` in `packages/pipeline/src/text/templates.ts`) drops the rule's toast (or, if the rule only toasts, the stage's). Not fixed here: places named in model lines that do not match the built world (the altar, the desk, the six guests) and a choice that names its own listener need the built world in the text pass (shared with stream K's wrong-place detector). Commit "text: one toast per event, moves the game has, signs that add something (#120, #122)" on l-w4.
- **Check:** `packages/verify/src/text.test.ts` "one toast per event (#120)" and `packages/pipeline/src/text/sentences.test.ts` "one toast per event in Pearls in the Snow (#120)" (hotel-heron bundle); both fail on the old code.
- **Round C:**

### #122: small text faults in The Drowned Archive (jump in a top view, sign repeats banner, ...)
- **Seen in:** drowned-archive, round A; severity polish; area pipeline
- **Symptom:** the boss says "Jump out of the way when I slam" in a top-view game whose dodge is a roll; the Ink Vault banner and sign say the same sentence; Ivo calls the player "Girl"; the boss coaches the player in its own voice.
- **Root cause (fixed part):** `plainTextIssues` read style, not the controls: nothing knew that a top-view game without `vault` has no jump; and nothing compared a sign with its region's banner.
- **Fix:** warn codes `text.no_such_move` (boss barks, hints, signs and dialogue saying jump when `canJump` is false: top view without `vault` held or from an item) and `text.sign_repeats_banner` (a sign repeating a sentence of its region's banner); the template step rewrites jump as dodge (`noJump`) and drops the repeated sentence from the sign, or, when what is left leans on it ("The Warden's door needs it."), shortens the banner to the region's name. Not fixed: forms of address from a character's bible ("Girl") and a boss coaching in its own voice need a prompt or skill change. Same commit as #120.
- **Check:** `packages/verify/src/text.test.ts` "moves the game has and signs that add something (#122)" and `packages/pipeline/src/text/sentences.test.ts` "moves and signs in The Drowned Archive (#122)" (drowned-archive bundle); both fail on the old code.
- **Round C:**

## verify

## sim

### #92: engine grammar with names
- **Seen in:** cannery-row, ringside-couriers, clockwork-mouse, drowned-archive, round A; severity minor; area sim
- **Symptom:** the engine's instructions read "Defeat the Victor Krall in Krall Cannery.", "Defeat the Governor Calder", "Smash 3 Relay Mast As" and "Defeat the Brass Owl in Clock Face."
- **Root cause:** the shared name helpers in `packages/spec/src/words.ts`, used by the sim's guide (`packages/sim/src/guide/names.ts`) and the pipeline's templates: `bossInSentence` gave "the" to any two-word name whose first word was not a known title and could not tell a person ("Victor Krall") from a title ("Iron Golem"); "governor" was not a title; `plural` added "s" to a trailing letter label; `placeInSentence` did not know "face" as a kind of place and treated "Warden's Vault" like "Bram's Dock". Guide tests had no boss with a personal name.
- **Fix:** `bossInSentence(name, { person })` (optional, additive) and `bossIsPerson(boss, npcs)`: a boss who is also a character (same id or name) takes no article; the sim's `bossName` and the pipeline's templates (`bossSay`) pass it. More titles (governor, inspector, doc, ...); a possessive whose owner is an office takes "the" ("the Warden's Vault", "the Governor's Spire"); more kinds of place (face, floor, office, lobby, loft, ...); a name ending in a label ("Relay Mast A", "Pump 2") pluralises its noun ("Relay Masts"). Fixture strings that change: "in Keeper's Hut" -> "in the Keeper's Hut" (side_emberwake), "in Post Office" -> "in the Post Office" (top_lanternfox), "in Quay Loft" -> "in the Quay Loft" (open_saltmarrow). Commit "words: persons, offices, labels and more places in engine text (#92)" on l-w4.
- **Check:** `packages/spec/src/words.test.ts` ("names from the study (#92)": Victor Krall with the person hint, Governor Calder, Clock Face, Warden's Vault, Relay Mast A) and `packages/sim/src/guide/guide.test.ts` (instruction "defeat a person": "Defeat Victor Krall on the Marsh Road. ..."). Both fail on the old helpers.
- **Round C:**

## worldgen

## runtime

## assets

## web

## server
