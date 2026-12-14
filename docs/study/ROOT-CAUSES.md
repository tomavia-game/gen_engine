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

## verify

## sim

## worldgen

## runtime

## assets

## web

## server
