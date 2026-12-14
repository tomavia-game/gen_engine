# Review: evals pages after the M1-M4 fixes (diff 82c7f027..1c4aca8c, read at merge 8cd1c78e)

Reviewer: independent, read-only. Worktree `.claude/worktrees/read-a` detached at 8cd1c78e (its second parent is 1c4aca8c; `git diff 1c4aca8c 8cd1c78e -- packages/evals apps/web evals` is empty).
What I **ran**: python scripts in `/tmp/claude-0/s/254064167164/scratchpad/evalcheck2/` (`items_diff.py`, `recompute.py`, `headline.py`, `rank.py`, `summ_diff.py`), plus `git show/log/diff`. What I **only read**: every `.ts/.tsx` I cite. I ran no tests, typecheck, build or browser. "Page shows X" below is what the code renders from the data, not something I saw in a browser.

## 1. Numbers recomputed from raw `items`

Definitions (mine, written from the record contract, see `recompute.py` docstring):
- per-item value: `ok` = 1/0 for every item; `seconds`/`usd` = item fields; `judged.<c>` = `item.judged[c].mean`; anything else = `item.metrics[k]` when present. mean/min/max/n over item-repetitions that report it; reps/repMin/repMax over per-repetition means; `items` = distinct item ids; `itemsKey` = sha256 of sorted ids joined by "\n", first 12 hex.
- ratio columns: usdPerUsable = sum usd / sum usablePerImage; secondsPerUsable = sum generationSeconds / sum usablePerImage.
- image-gen: sheets = item ids not starting `edit-`, edits = `edit-*`; `edit.X` reads `X` over edit items.
- same character = every judge's faithfulness score >= 3; usable edit = `metrics.keptBase == 1` AND same character; limb hint fired = `limbGain >= 2` (cross-checked against `flags.limbSuspect`).
- judged style on the sheets = mean over the 27 sheet item-reps of `judged.style.mean`.

**Result: every `summary` key of all 60 run files matches my recomputation** on mean, min, max, n, reps, repMin, repMax, items and itemsKey. 65 fields differ by exactly 1e-6 in the sixth decimal (e.g. `evals/runs/elements/claude-haiku-5-5--20261214-5428a42.json usd.repMin` stored 0.001823, mine 0.001822); all are rounding of the last digit (Python float rounding vs `Math.round(x*1e6)/1e6`), none is a definition difference. No key on items is missing from a summary (non-image suites). `evals/index.json` summaries equal the run files' summaries for all 60 runs; `totalSpendUsd` 34.4363 = sum of `spendUsd`.

Headline numbers (from `headline.py`):

| Claim | Mine from items | Holds |
|---|---|---|
| Usable edits Flare 12/18, Sunburst 13/18 | 12/18 (`gpt-image-2.6-flare--20261214-3299c88`), 13/18 (`gpt-image-2.6-sunburst--20261214-2a07a8d`) | yes |
| keptBase 0.944 / 0.833; same character 0.667 / 0.889 | 17/18, 15/18; 12/18, 16/18 | yes |
| Limb hint 9/18 Flare, 6/18 Sunburst | 9 and 6 (limbGain>=2 and flags.limbSuspect agree) | yes |
| Inkpot hurt: 3/3 Flare, 0/3 Sunburst; Flare judged 2, Sunburst 4 to 5 | 3/3 and 0/3; Flare faith means 2,2,2; Sunburst 4.5,4,5 | yes |
| Judged style, nine sheets: Sunburst 3.94, 2.6 Flare 3.72, 2.5 Flare 3.65 | 3.9444, 3.7222, 3.6481 (n 27 each) | yes |
| Library checks on sheets 1.000 / 0.963 / 0.926 | 27/27, 26/27, 25/27 | yes |
| keptBase equals the old editsPassed | 17=17, 15=15 per item | yes |
| Games shipped / finished: Claude 6/6, OpenAI 3/6 (ranked runs) | lineup-claude aee6f12: ok 6, shipped 6; lineup-openai a59dc7e: ok 3 (side 0/3, top 3/3), shipped 3; 3 items `flags.cause == "engine"` (side r1-r3) | yes |
| Earlier OpenAI single runs | 6ee61b9: 1/1; 7e3a5b0: 5/5 (not latest, unranked) | n/a |

The method text's derived numbers (`facts.ts`) also follow: usable `Math.round(mean*n)` = 12 and 13; flagged 9 and 6; jarHurt passed 3/3; imageChecks min 25 of 27 (item-reps, called "sheets"); picking lo/hi 92.6%/94.3% over the six ranked models.

## 2. Ranking code

Read `packages/evals/src/rank.ts`, `apps/web/lib/evals/rank.ts`, `suite.ts`, `facts.ts`, the three pages; ported `rankMetric` to `rank.py` and ran it over `evals/index.json` (output `rank-all.txt`).

- **Different item sets: holds for distinct item ids.** Every stored Stat has an `itemsKey` (checked above). `rankMetric` (rank.ts:149-152) leaves a run unranked when its key differs from `referenceItems`; the web `rankOn` only re-applies the same contract and is a no-op on current data. Overview boards (`leaderboards`), suite tables (`bestPerColumn`), model pages (`rankOf`) and method facts (`rankGroups`, `rankOn`) all go through `rankOn`. Fallback: a Stat with no `itemsKey` groups as one "unknown" set and is ranked only beside other key-less Stats (rank.ts:111-122); no such Stat exists now. A scoped suite with an unscoped column throws (summary.ts `summariseWith`). I found no path that ranks two different id sets together.
- **"Most runs, then larger, then newest": implemented as stated** (rank.ts:111-122). Ties beyond that cannot occur (the newest stamp includes the run id). Note the vote counts runs before the three-repetition check, so a set held by several 1-2 repetition runs on the reference code could outvote a set of 3-rep runs; no current data hits this. NOTE.
- MINOR, stale doc: rank.ts:15 still says the reference item set "is that of the newest run in the set", contradicting `referenceItems`.
- **MINOR: same ids, different item-reps.** "Same items" means the same distinct ids, not the same item-repetitions; failed items drop out per repetition. 22 ranked columns compare different n inside one item set, e.g. image-gen `complexity`: 2.6 Flare n27, Sunburst n26, 2.5 Flare n25 (ranked 1, 3, 2); `paletteDistance` n26/n25/n27; match `goldAgreementBoth` Savant n15 beside n18 (1=). The page does print "over N of M items" for these (suite.ts `coverageText`), so it is disclosed; the ranking still compares survivors.
- **"Best" for a single run: not possible in tables** (`bestPerColumn` needs >= 2 ranked rows and not all tied, web rank.ts). **MAJOR: a lone ranked row still gets rank "1" on the overview and "1st of 1" on the model page.** In games, 14 shipped-only columns rank lineup-claude alone and list lineup-openai as "measured on a different set of items" (its set is `top` only because the three side games failed, the failures the stream itself attributes to the engine). Two are overview entries: `issuesShipped` (Bugs board) and `worldComplexity` (Visual complexity board), so the overview shows "1 Claude line-up" with no ranked competitor (Leaderboard.tsx:76-77, format.ts:115; model page `placeText`). The stream's own reason for `referenceItems` (stream doc line 214, "would have ranked the OpenAI line-up alone") now applies the other way round.

## 3. Page text that claims more than the data

- **MAJOR** apps/web/lib/evals/method-text.ts:71. "on the slots both labellers accept, the six ranked text models agree … on 92.6% to 94.3% of slots, against 89.6% for the engine's own search with no model". The 89.6% is `baselineAgreement`, scored against the first labeller only and over all fresh gold slots (packages/evals/src/suites/match/score.ts `ba = agreement(baseline, gold, cov.fresh)`; index.ts:110,114), not against the both-labeller set. The two sides use different references and different slots.
- **MAJOR** method-text.ts:61: "A model is never ranked or highlighted on agreement with labels it wrote itself." The first labeller is recorded only as "agent, from library descriptions" (gold/*.json `labelledBy`, gold/agreement.json `first`), "of the Claude family". Claude Opus/Sonnet/Haiku 5.5 are ranked on `goldAgreement` (Opus 1=). If the agent ran on one of them, this sentence is false. The files cannot show it either way.
- **MAJOR** Games engine cause stated as fact: method-text.ts:84 ("on the engine's own generator and checks, not on what the models wrote … That fault is fixed in the Milestone 2 code") and :89 ("The other line-ups passed the same prompts by the chance of their layouts, so … no proven difference"); games limits (packages/evals/src/suites/games/index.ts:70, "passed the same prompt by the chance of its layout"). The flag is hard-coded in `ENGINE_CAUSE` (packages/evals/scripts/resummarise.ts:79). The raw records are committed (docs/feedback/streams/a-failed-side-games/), but the diagnosis is not: I found no committed stream L text that analyses them (grep for "Bell Crown", "gatehouse", "a-failed-side-games" in docs: only the README that poses the question, and a-evals.md:213 restating it). "By chance of layout" and "fixed in M2" rest on an account outside the files.
- MINOR method-text.ts:60: "first place on judged readability is shared by GPT-6.2 Astra, GPT-6.2 Sol and Claude Opus 5.5, so the scores do not simply favour their own family". One board cannot show the absence of self-preference by Claude judges (Sonnet is 4th and Haiku 5=).
- MINOR components/evals/parts.tsx:18: the "judged" tag's tooltip "Scored by blind judges, not measured in code" now also sits on `comprehensionPassed` (a pipeline small model, whose own about says "not a blind judge") and on `edit.usable` (half measured).
- Holds: no "wins", "as good as" or "best model" wording found. The "cheapest does as well" sentence (method-text.ts:71) prints only when every ranked row ties; it does not on current data (goldAgreementBoth has 1= and 4=). Style "comes first" (Sunburst alone, spreads do not overlap) and "2.9 times as fast" follow the data.

## 4. Raw measurements, deletions, outside dependencies

- No run file deleted or added (61 modified, `git diff --name-status`). Top-level keys that changed: only `items`, `summary`, `notes`.
- **No pre-existing `items[]` value changed** (`items_diff.py`, a recursive compare of every item between the two commits). Additions only: `metrics.sizeRatio` and `metrics.keptBase` on the 36 edit items of the two ranked 2.6 runs; `flags.cause = "engine"` on 3 items of games a59dc7e.
- Summary changes (`summ_diff.py`): outside the two 2.6 image runs, only additions (spread fields, items, itemsKey). In those two runs the sheet columns moved from n45 to n27 (edits removed) and the edit columns were renamed `edit.*`, as the stream states.
- NOTE: `sizeRatio` was measured from PNGs in the uncommitted `out/raw` (resummarise.ts header and `remeasureEdits`); the committed samples are WebP, so it cannot be reproduced from the repo. It feeds only the unranked `edit.sizeRatio` column and the size check folded into `keptBase`; `keptBase` is forced equal to the committed `editsPassed` (resummarise.ts, throws otherwise), so no usable count depends on it.
- **MAJOR (M4 not done as claimed)** method-text.ts:137 hard-codes "eleven runs", "one more run … cancelled", "About $42", "$38.13 for ten of them", "about $3.80", "at most about $0.55". The stream says "The method text is now computed from the committed files where it states a count or a total" (a-evals.md:212); this paragraph is not, and the files it sums are not committed. Across all refs I found only 18 off-tip result files from two commits (c1afd15, eb392c9), $7.58 in total. I cannot verify $38.13. Other hard-coded figures on the page: "3,189 assets" (:39, dated), "about twelve minutes" (:39), the live-site paragraph (:131).

## Other findings

- **MAJOR (M2 survives on the sample cards).** Edit items store unprefixed `checksPassed`, `usablePerImage`, `usdPerUsable`, `generationSeconds` (raw, unchanged). (a) `itemScope` (apps/web/lib/evals/suite.ts:170-185) votes by raw metric keys. For an edit item those keys match only sheet-scope ids, so every edit sample is placed under the "Sheets from a brief" heading on /evals/image-gen. I simulated it: `edit-jar-hurt` votes `{sheets: 30}`. The unit test (suite.test.ts:77-80) passes only because it stores the prefixed key `edit.b` on the item, which real data never does. (b) `SampleCard` (components/evals/Tables.tsx:174, 200-213) labels each raw key with the sheet column's definition. So Flare's `edit-jar-hurt` r1 card (judges 2 and 2, not usable) shows "Passes library checks 100%", "Usable sprites 1" and "Dollars per usable sprite $0.048". The same card is on the model page (`showSamples`). Count-wise this is the M2 statement again, per picture.
- NOTE: `facts.ts:150` counts the inkpot pictures as passed on `checksPassed === 1 || editsPassed === 1`. This equals keptBase here (3/3), but it reads the old field, not `keptBase`.

## Classification summary

BLOCKER: none found. No false aggregate number and no ranking across different id sets.
MAJOR: (1) edit samples filed under "Sheets from a brief" and labelled "Passes library checks"/"Usable sprites"; (2) a lone ranked line-up shown as "1" on the Bugs and Complexity boards and "1st of 1"; (3) picking finding compares both-labeller agreement with a first-labeller baseline; (4) "never ranked on labels it wrote" is unverifiable for the first-labeller agent; (5) the engine cause and "passed by chance" stated as fact without committed evidence; (6) the accident spend paragraph is hard-coded, contrary to the stream's M4 claim.
MINOR: survivors behind "same items" (n differs, disclosed); stale rank.ts:15 comment; the judged tooltip on non-blind columns; the "do not simply favour" inference.
NOTE: referenceItems votes before the reps check; sizeRatio comes from uncommitted PNGs; facts.ts reads editsPassed.
