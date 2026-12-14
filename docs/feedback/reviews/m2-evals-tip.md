# Review: evals hand-in at bf4c223d (read-only)

Worktree: /home/user/gen_engine/.claude/worktrees/read-a. Paths below are relative to it.

How I checked: I recomputed every number marked "computed" with node one-liners over evals/index.json, evals/runs/**.json, evals/judged/{keys,answers}, the gold files and library/manifest.json. I also re-implemented the ranking rule (packages/evals/src/rank.ts) in a script and ran it on the committed index. Items marked "read" I only read.

## Findings, by severity

### MAJOR

**M1. image-gen ranks models on different item sets: 15 items for the two 2.6 models, 9 for 2.5 Flare. One judged rank comes only from this mix.**
- Where: packages/evals/src/rank.ts:95-122 compares `summary` means. It never checks that two runs measured the same items.
- The 2.6 runs include 18 edits. The edits score very differently from the sheets (computed):

  | Measure | 2.6 Flare, sheets | 2.6 Flare, edits | 2.6 Sunburst, sheets | 2.6 Sunburst, edits |
  |---|---|---|---|---|
  | judged.style | 3.72 | 4.83 | 3.94 | 4.83 |
  | Dollars per item | $0.041 | $0.048 | | |
  | Dollars per usable sprite | 0.0064 (sheets only) | | | |

  Dollars per usable sprite for 2.6 Flare is 0.0103 as published, with the edits included.
- Published "Fit with the painted storybook family" (the judged leaderboard): Sunburst 4.30 [4.27–4.33] is 1st, Flare 4.17 [4.13–4.20] is 2nd, 2.5 Flare 3.65 [3.39–3.78] is 3rd. All three are strict ranks.
- On the nine sheets, the only items all three models share, the ranks change. Per-repetition style:
  - Sunburst: 4.00, 3.89, 3.94
  - 2.6 Flare: 3.72, 3.72, 3.72
  - 2.5 Flare: 3.39, 3.78, 3.78

  That gives Sunburst 1st and the two Flares tied at "=2". The published strict 2nd and 3rd are produced by the edit items.
- The same mix sits behind every image-gen column: Finished, Seconds, Dollars, Passes library checks, usdPerUsable, readability and faithfulness. It does not change another rank today, but every 2.6 number on the leaderboard includes the edits.
- Fix: rank only runs whose `inputs.items` (or `inputs.hash`) match. Or report the edits as their own metrics (editsPassed already exists) and keep them out of `ok`, `checksPassed`, `usdPerUsable`, `generationSeconds` and `judged.*`. Rebuild the index.

**M2. "Passes library checks" on the validity leaderboard counts edits, including the three limb-grown inkpots that the method page itself calls the wrong character.**
- Where: packages/evals/src/suites/image-gen/edit-run.ts:162 sets `checksPassed: pass, editsPassed: pass, usablePerImage: pass`.
- 2.6 Flare shows 97.8% (44 of 45). 3 of those 44 are the jar-hurt edits flagged `limbSuspect` and judged 2/5 for faithfulness.
- "State pictures that pass" shows 94% (17 of 18) for Flare against 83% for Sunburst. If the three pictures the site calls wrong were counted as failures, Flare would be 14 of 18 (78%).
- The ranks do not flip, because the spreads overlap. The leaderboard label still claims library checks for 18 items that never went through the library's processing.
- Fix: keep edits out of `checksPassed` and `usablePerImage`, as in M1. Optionally show beside "State pictures that pass" how many passing edits were limb-flagged.

**M3. The match suite's gold agreement is a model's opinion but is labelled "measured in code". One ranked subject is graded against labels it wrote.**
- Where:
  - packages/evals/src/suites/match/metrics.ts:6-7. The kind is "measured", and the method page shows it as "measured in code" (apps/web/app/(site)/evals/method/page.tsx:160).
  - packages/evals/src/suites/match/gold/agreement.json: `"second": "openai:gpt-6.2-astra"`. The first labeller is recorded only as `"agent"`.
- GPT-6.2 Astra is a ranked subject. On "Second labeller agreement" (0.950) and "Both labellers agreement" (0.947) it has the highest mean and is highlighted as best (=1) in the suite table (apps/web/lib/evals/rank.ts:81-92).
- The metric's about sentence names only "an OpenAI model". The method page says the labellers were "one Claude, one OpenAI" and does not say the OpenAI one is a subject.
- None of these columns has a leaderboard category, so no leaderboard is affected. The suite table and the "94%" finding are.
- Fix: mark these columns as labelled by models; the page could tag them like judged columns. Name gpt-6.2-astra as the second labeller on the page. Do not highlight a "best" on a column graded against one of the subjects' own labels. Record what "agent" was.

**M4. The accident sentence on the site does not match its own sources.**
- Where: apps/web/lib/evals/method-text.ts:47 says the workflow "ran by accident on ten other branches" and the runs were "made on ten different versions of the code".
- The sources say otherwise:
  - .github/workflows/evals.yml header: "twelve times (eleven runs to the end on other streams' branches, one cancelled on the integration branch)".
  - docs/feedback/streams/a-evals.md:177 lists eleven branches plus the integration branch: visuals, regional, gallery, revise, controls, openworld, difficulty, telemetry, mechanics, study, art.
  - docs/feedback/LEDGER.md:37 says "twelve runs".
- The $42.48 itself does add up from a-evals.md:177. Two of its parts are estimates: the art branch is "about 3.80" and the cancelled run "about 0.55". The site states the total as an exact recorded fact.
- Fix: say "eleven other branches and once, cancelled, on the integration branch". Write "about $42.48" or name the estimated parts. Cite a-evals.md as the source.

### MINOR

**m1. The cost leaderboard's 1st place rests on an estimated price.** gpt-image-2.5-flare ranks 1st (not tied) on "Dollars per usable sprite", at 0.00326 against 0.0103. Its dollars are `fallback:gpt-image-2.6-sunburst` (priceSource flag on all 27 items; note "A model in this run has no list price"). The row carries the est. tag, but the rule ranks it like any other. Fix: list est. dollars as not ranked (a new UNRANKED reason in packages/evals/src/rank.ts:25), or tie them.

**m2. "the right size" is not a check the code makes.** method-text.ts:40 says each limb-grown picture "passed every shape check (one figure, a clean background, the right size, not an unchanged copy)". measureEdit (edit-measure.ts:229-243) scales the result to the base's height first and checks only proportions (heightRatio), foot offset, histogram and change. Pixel size is never checked, so a 32×32 result passes. Fix: say "the right proportions", or add a minimum figure height in raw pixels.

**m3. The limb flag is not specific, and the findings imply it is.** `limbSuspect` (LIMB_SUSPECT = 2, edit-run.ts:120, justified as "what the one limb-growing edit seen so far showed") fires on:
- 10 of 18 Flare edits: 3 jar, plus hero hurt and tell, and all three wolf-hurt edits plus one wolf-tell;
- 6 of 18 Sunburst edits.

"Flagged all three" (method-text.ts:40) is true, but the flag also fires on bodies that have limbs. The flag table (apps/web/lib/evals/suite.ts:63-77) merges repetitions into distinct values: edit-hero-hurt, flagged in 1 of 3 repetitions, shows the same as an item flagged in 3 of 3. Fix: show "k of 3" in flag cells, and say on the findings line that the flag also fires on the hero and the wolf.

**m4. Changes the creator is told: the Claude line-up shows "–" and the page does not say why.** Only the OpenAI run was backfilled; its note covers that run. The reason the Claude run was not backfilled (its raw artifact could not be downloaded, a-evals.md "After the ranked runs") is not on the page. Fix: add a run note to lineup-claude--20261214-aee6f12.json, or a suite limit.

**m5. "five whole games on the OpenAI line-up" should be six, in two runs.** The earlier OpenAI runs are 7e3a5b0 (5 games: side, top, city, survival, new-area; two open worlds) and 6ee61b9 (1 side-view game) (method-text.ts:10).

**m6. The drawing finding does not match the site's own readability ranks.** method-text.ts:39 says the judges "put GPT-6.2 Astra and GPT-6.2 Sol first, then Claude Opus". On readability the rule ties Opus with them at =1: Sol [4.25–4.625] and Opus [4.1875–4.25] touch, and touching counts as a tie. The sentence holds for faithfulness only.

**m7. "Three times as fast" overstates.** Flare against Sunburst on "Seconds per image" is 8.43 against 22.76, which is 2.7×; against 2.5 Flare it is 2.1×. It reaches 2.95× only on the nine sheets, which the page does not show. Fix: "between two and three times".

**m8. Survivorship in two columns.**
- Haiku's judged vector scores cover 20 of 24 drawings: its 4 invalid ones are not judged.
- Savant's gold agreement covers 15 of 18 games: its 3 timeouts are excluded.
- Both rows sit in ties on numbers that ignore their failures, and the 94% finding does not mention Savant's 3 timeouts.
- Image-gen does judge its failed items, so the two suites differ.
- Fix: score a missing output as the lowest value, or say in the finding which outputs the score covers.

**m9. The findings describe a fix that is not in this commit.** method-text.ts:41 says "it now builds each shortlist from the game's refined needs". That fix is commit 5312206c on origin/claude/dazzling-turing-xmvez6-art, which is not an ancestor of bf4c223d. If evals merges first, the sentence is false until the art branch lands. That fix also drops the same-kind requirement from the match suite's Valid ids rule (score.ts), so Valid ids will mean something else after the merge.

**m10. Thresholds have no recorded basis.** In edit-measure.ts:29-38, only MIN_CHANGED_SHARE has a stated reason. MIN_BORDER_CLEAR 0.9, MAX_HEIGHT_RATIO 1.5, MAX_FOOT_OFFSET 0.25, MAX_BASE_HISTOGRAM 0.6, CHANNEL_STEP 48, FOOT_BAND 0.06 and the protrusion radius and size (4%, 0.3%) have none.

edits.test.ts covers: unchanged, two figures, opaque background, the limb proxy, and precedence of the product check. It does not cover: an empty or blank picture, the shape-ratio boundary, foot offset, the histogram "other_character" check, or a tiny picture.

Also, when the product check is present, `ok` ignores every independent check except "unchanged" (edit-measure.ts:261). A blank picture would then pass if the product passed it. These runs used the independent checks, so they are not affected.

### NOTE

- **n1. Hard-coded numbers in apps/web/lib/evals/method-text.ts.** These match the data today but will go stale; the "State on 14 December 2026" stamp helps.
  - 3,189 assets
  - three image models, nine sheets, six sprite edits, seven named text models, two prompts
  - "two OpenAI models above every Claude model"
  - 95% overlap, kappa 0.80 (could be read from agreement.json)
  - about 94% and 90%
  - six of six, three of six
  - 25 of 27
  - three of three, 2 of 5, 4 to 5
  - $42.48
  - everything in LIVE_CONTEXT_TEXT (read only, not checked)
  - the suite limit "8, 9 and 10 of 10" (games/index.ts)
- **n2. The stream's claim of "15 models and line-ups" is wrong; the page is right.** The page computes the subject count (apps/web/lib/evals/rank.ts:157, overview) and shows 16. The extra subjects are the unranked gpt-image-2, gpt-image-2.5-sunburst, gpt-6.1-terra and gpt-6.3-astra.
- **n3. Some result changes happen outside the recorded code tree.** "Same code" is `git rev-parse HEAD:packages` plus the sha256 of library/manifest.json (packages/evals/src/provenance.ts:159-175). Skills are covered through bundle.gen.ts. Not covered: library image files changed in place without a manifest change, the judge rubric and packets (evals/judged), and `judge merge` or `backfill-changes`, which edit a run file after the fact with later code while keeping the run's `code`.
- **n4. Some ranked comparisons use different subsets.** Bugs left in what ships averages Claude over 6 shipped games (side and top) and OpenAI over 3 (top only); on the top-view game alone Claude has 5.67. Valid picks n differs: Sol 5, Astra 8, others 12. The n is shown.
- **n5. The "accident" cost and the overview total measure different things.** "What the evals themselves cost is the sum of the spend recorded in the result files" covers model spend in the 60 runs only. Gold relabelling ($0.78), sanity calls and judging are not in it.

## A. Recompute and compare

| # | Claim | My number (computed) | Page source | Verdict |
|---|---|---|---|---|
| 1 | 60 runs, $34.44, "60 runs of 15 models and line-ups" | 60 runs; total 34.4363 = sum of the 60 runs' spendUsd; each run's spendUsd = sum of its items' usd (all 60); 16 subjects | page.tsx:33 through `overview()` (rank.ts:150-160) | Runs and $ agree. Page shows 16, which is correct; the claim of 15 is wrong (n2) |
| 2 | image-gen: 3 ranked; 45/45/27; "Edits passed" for the 2.6 models | 3 ranked (2.6 Flare, 2.6 Sunburst, 2.5 Flare); 45, 45, 27 items; editsPassed 0.944 (17/18) and 0.833 (15/18), absent for 2.5 | summary from index via rankMetric / ResultsTable | Agree. The column is labelled "State pictures that pass". See M1 and M2 |
| 3 | vector: 7 ranked, 24 each; Haiku 83% valid; readability highest Astra 4.67 | 7 ranked, n=24; Haiku 0.8333 [0.75–1], others 1; readability Astra 4.667, highest mean but ranked =1 with Sol and Opus. Judged means rebuilt from answers and keys match the run files exactly | index summary | Agree (m6 on the findings wording) |
| 4 | match: 7 rows at 0.938–0.945, baseline 0.896, Savant finished 83% | 0.9378–0.9446, all tied =1; baseline 0.8964; Savant ok 0.8333 | index summary | Agree (m8) |
| 5 | elements: valid picks 100%; picks broke games only for Sol and Savant | validPicks 1 for all 7; unproven 0.083 (1 of 12) for Sol and Savant, 0 for the rest | index summary | Agree |
| 6 | games: Claude 6/6, OpenAI 3/6; bugs written 2.2/2.2; bugs shipped 6.2/8 | shipped 1.0 and 0.5; errorsBefore 2.167 and 2.167; issuesShipped 6.167 and 8.0 | index summary | Agree |
| 7 | judges 2 per item; spread image-gen 0.17–0.22, max 2; vector 0.04–0.38; gold 95.1% of 206, kappa 0.80 | image-gen 0.170 / 0.178 / 0.222, max 2 (Sunburst); vector 0.042 to 0.375, max 1; n=2 everywhere. Gold recomputed from the 12 files: 206 slots, overlap 0.9515, Jaccard 0.802, kappa 0.802, 1,516 decisions | spreads are shown per sample only; 95% and 0.80 hard-coded (method-text.ts:32) | Agree (n1) |

## B. Ranking logic

- Rule: packages/evals/src/rank.ts:95-122. The site uses it through apps/web/lib/evals/rank.ts.
- Ties come from overlapping spreads across repetitions (rank.ts:86-88; touching counts). There is no stated tolerance. Ties chain one neighbour at a time and are shown as "1, =1, 3".
- Can a model rank above another whose range overlaps it, with no tie mark? Not in practice. A run's overall mean lies within its own per-repetition range (a weighted average, and the same holds for ratio metrics), so any overlap between two rows that are not neighbours also overlaps the row between them, which ties.
- Same code: packages tree hash plus manifest sha256, with the dirty flag (provenance.ts). The reference is the newest clean latest run (rank.ts:70-73). A run without code or library is "run on older code" (rank.ts:79). Today every ranked run is on 628e3469 / aafce08a; the manifest hash and its 3,189 assets were checked.
- Unranked runs are kept out of ranks, the "best" highlight (rank.ts:81-92) and "=2nd of 7" (placeOf). They enter only the bar scale (barMax) and the scatter plot, which shows no rank.
- Gap: nothing checks that runs measured the same items (M1).

## C. Deterministic versus judged

- **Judged, and labelled "judged" everywhere** (ResultsTable header and class, Leaderboard tag, method table):
  - image-gen: judged.style, judged.readability, judged.faithfulness
  - vector: judged.readability, judged.faithfulness

  The judged leaderboard ranks them.
- **Computed by code from outputs:** every other image-gen, vector, elements and match column (validity, complexity, palette, seconds, dollars, edit proxies), and the games columns from verify and playtest records.
- **Labelled "measured in code" but resting on a model's opinion:**
  - match goldAgreement, goldAgreementSecond, goldAgreementBoth (labels written by two models, one of them a subject; M3). eraMismatch and mismatches, which is on the bugs leaderboard, use the gold file's eras and biomes, also written by the labeller.
  - games comprehensionPassed: "a small model reading the opening cold", per its about sentence. It is the pipeline's own internal check, not a grade of the subject, but it is a model's verdict shown as "measured in code". Fix: tag it.
- No judged score feeds a rank without a label.

## D. New code

- What the edit measure checks (edit-measure.ts):
  - clear background (slicer, plus border ring ≥ 0.9);
  - exactly one figure, not cut off;
  - aspect ratio within 1.5× of the base;
  - foot centre within 0.25 base widths;
  - 3-bit colour histogram within total variation 0.6 (for "same character");
  - changed share ≥ 0.1 ("unchanged");
  - reported only: solidity ratio and limbGain (thin parts after an opening of radius 4% of the height).
- Palette: only the histogram gates. basePaletteDistance is reported only. Size: not checked (m2).
- Input handed back: fails as "unchanged", tested at edits.test.ts:76-82. A mirrored or shifted copy would pass.
- Blank picture: fails as "empty" (not tested).
- Wrong size: passes (m2).
- Deterministic: yes for the measurement (no clock, no randomness, no network). edit-run.ts uses realClock only for the seconds column and a frozen clock in dry runs. The dry-run byte-identity test is at edits.test.ts:141-146.
- Limb flag on the page: it appears only as a separate per-item flag table ("Limb suspect"). It is not part of "State pictures that pass", which therefore counts Flare's three limb-grown inkpots as passes. See M2 and m3.
- changesTold (collect.ts changesOf, raw.ts, metrics.ts, scripts/backfill-changes.ts):
  - The notes-based count is exact for code 628e346: output.changes = [SLOW_OPEN_CHANGE?] + repair's `changes`, and each repair line is written once as a "changed: " note (packages/pipeline/src/stages/repair.ts:903; run.ts:200-201, 401).
  - The backfill refuses to touch any other number and records a note.
  - Recomputed: OpenAI top-view games 1, 12, 0, mean 4.33 [0–12]. Claude is absent (m4).

## E. Match gold labels

- The relabel commits 8f14e981 (12:59) and 671b8298 (13:00) come before every ranked match run (13:07 to 13:31).
- `git diff 628e3469 6cf79fe6` (the run tree against HEAD:packages) touches no gold file. So the stored match scores were computed against the gold labels exactly as committed here, and can be reproduced from the committed files.
- The method page says plainly that the picking suite was measured before the matching fix and that the open-world labels must be redone (method-text.ts:41).
- Caveat m9: the fix it describes is not in this commit.

## F. Costs

- The sum of spendUsd over the 60 run files is 34.4363, equal to evals/index.json `totalSpendUsd`. Every run's spendUsd equals the sum of its items' usd.
- The page reads the total from the index (page.tsx:33) and each run's spend from the index (RunTable).
- est. tags come from `usdEstimated`, which is true for gpt-image-2, both 2.5 image models, 6.1 Terra and 6.3 Astra.
- $42.48 is hard-coded (method-text.ts:47). It agrees with the sum in a-evals.md:177, which includes two estimated parts; the branch count is wrong (M4).

## Verified by computing / only read

- **Computed:** everything in the A table; the ranks of every image-gen, vector, match, elements and games metric under the rule; the sheet-only and edit-only splits; the judged means rebuilt from answers and keys against the run files; the gold agreement; the spend sums; the manifest hash and asset count; git ancestry and ordering of the gold, runs and the fix.
- **Read only:** LIVE_CONTEXT_TEXT figures; the price-table fallbacks for text models; Leaderboard and Charts rendering; whether the product check module exists elsewhere.
