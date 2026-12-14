# Acceptance: what the owner asked for and how each part is proved

The round is done when every row below has proof a machine produced: a test, a headless playthrough, a measured number, a live URL that answers. "Someone looked at it" is not proof. The words in quotes are the owner's.

How to use this file: each stream keeps an **Evidence** section in its own stream doc with one entry per row id it owns (the id, what was run, the result, where the files are). The lead copies the result into the last column at each integration. A row with no proof is not done, whatever the code looks like.

State: `open` (not proved), `part` (some proof, named gap), `done` (proved, evidence linked).

## 1. Model evals

| Id | Asked | Owner | Proof | State |
|---|---|---|---|---|
| 1.1 | "evals for different models in terms of visuals and element combination" | A | Suites that create visuals and suites that combine existing visuals and elements into games, runnable from one command, results as files in `evals/`. | part: merged at `f86feb6e` (one command per suite, dry runs in the tests); the three-repetition runs wait for Milestone 1 code |
| 1.2 | "test out different OAI/anthropic models" | A | Results exist for several OpenAI text models, the OpenAI image models, several Anthropic models (run in Actions with the repository key) and SubQ Savant. The model list is in the results, not in prose. | part: merged; five OpenAI image models, five OpenAI text models, Haiku, Sonnet and Opus 5.5 and Savant in the text suites; whole games for the OpenAI line-up only; all one or two repetitions |
| 1.3 | "on a separate part of the site" | A | `/evals` answers on the live site and shows the stored results. | part: merged; browser check 21 of 21 steps at two widths on a local build; not deployed |
| 1.4 | "categories like cost, visual complexities, speed in generation, speed in combination, number of bugs, etc." | A | Each named category is a column with a number per model: cost, visual complexity, generation time, combination time, bug count; plus the others the suites measure. | part: merged; every category has numbers; nothing ranked until the three-repetition runs |
| 1.5 | "stick to deterministic qualities ... if you feel the need to include non deterministic qualities have fable judges" | A | Every metric says how it is computed. A metric that needs judgement is marked as judged, is scored by Fable judges with a written rubric, and the judges' packets and answers are stored. | part: merged; two blind Fable judges scored the 45 image outputs; vector drawings not judged yet |

## 2. Visuals, mechanics, planning, controls

| Id | Asked | Owner | Proof | State |
|---|---|---|---|---|
| 2.1 | "the planning process to find if new visuals need to be generated for a game" | B | A visual plan runs for every game: the states its mechanics can reach, and for each whether art was matched, derived by the runtime, generated for this game, or missing. A game with a missing state does not ship without an issue in its report. The coverage numbers are on the job. The plan can answer "new art is needed" and act on it: one real job where it generates a state image, with cost and frames (review 1, item 13). | open |
| 2.2 | "in the current game 'heat run' there is no visual for a car being blown up so it is just rotated" | B, C | The live Heat Run, replayed in a headless browser after the deploy: a vehicle smokes, burns in its own heading, explodes with a blast, and leaves a wreck. Before and after frames are stored. A coverage test fails if any reachable state has no presentation in any renderer. | open |
| 2.3 | "the mechanics are quite janky" | C | Measured before and after on the reference city game and Heat Run: the driving and collision numbers C chose as the definition of feel (in its stream doc), each with its target and the value now. Also what a person sees: a scripted drive in the real player with heading jumps, position jitter and camera lag measured before and after, and the captures judged blind by Fable judges (review 1, item 14). The open-world acceptance run passes. | open |
| 2.4 | "mimic existing games more closely (you can use web search and deep research ...)" | C, B | `docs/feedback/research/` holds the research with named public sources, and each change made because of it names the finding it came from. No existing game's names or content reach game text or code. | open |
| 2.5 | "a user can edit the controls before a game is generated" | D | On the design sheet a creator changes bindings; the generated game starts with them. A browser test does it. | part: merged at `355a42b6` (controls editor on the design sheet; 972 tests), not deployed; vehicle and build rows still share on-foot bindings |
| 2.6 | "... and after" | D | In a finished game a player changes bindings in the pause menu and they hold after a reload; the creator can save them as the game's defaults. A browser test does both. Hints on screen show the changed keys. | part: merged at `355a42b6` (controls saved as a new version, saves kept), not deployed |

## 3. Revising a finished game

| Id | Asked | Owner | Proof | State |
|---|---|---|---|---|
| 3.1 | "a user can revise a game after it is fully generated" | E | On the play page the creator writes what to change and the game changes. A browser test on the fixture pipeline and one real-model revision of each kind (balance, text, content, art). | part: merged at `1a9e1820` (real-model round: 7 of 7 supported requests published), not deployed |
| 3.2 | "which will edit the code in place" | E | The revision edits the stored game (same id, same link, a new version); nothing is regenerated that the request did not touch. A test compares the spec before and after and shows only the requested parts changed. The revised game is verified by the bots before it replaces the old one (a balance edit by the human profile of the game's difficulty); a failed revision leaves the game as it was. Saved controls, the human report, state art and the reference card survive a revision (review 1, items 1, 2 and 16). | part: merged; the single finishing function shared with new jobs is still to come |
| 3.3 | "let the user know when the edits are done" | E | The page shows progress and a clear done or failed notice with what changed, also for a creator who left and came back. | part: merged (progress screen and a done notice; browser flow 13 of 13), not deployed |
| 3.4 | "max 3 edit prompts per game after generation for now" | E | A prompt counts when edit work was done on it (the edit was published, changed nothing, or could not be proven by the bots). It does not count when it was turned away before any work (refused, or a kind of change the engine does not make), when a newer edit replaced it, or when it ended by an engine or provider fault. At most nine revision jobs may ever start for one game, so the give-back cannot be used without end. The server refuses a fourth; the page says an edit uses one of three before sending and shows how many are left. Tests for each case (review 1, item 17). | part: merged; the count moves to the route (ruled 08:15 UTC, code review 1 item 5) |

## 4. New art, new games, playthroughs, issues, fixes

| Id | Asked | Owner | Proof | State |
|---|---|---|---|---|
| 4.1 | "generating a bunch of new visuals across lacking categories (try to expand to new areas, like open world games ...)" | I | The audit before and after: poor matches and fallbacks by category over the same stored games, the count of new assets by category, and the new areas now covered. Also blind before and after frames of the same stored games judged by Fable judges (review 1, item 33). | part: merged (library 2,408 to 3,049 assets; poor entity matches over 123 stored games 903 to 302; wrong-setting street art and set pieces 626 to 12; blind pairs prefer the new picture in 73% and 74%); not deployed |
| 4.2 | "generate 10-15 games across various concepts and types of games" | J | A table of the games: prompt, kind, view, model, job id, link. At least 12 on the code that ships. | open |
| 4.3 | "do full playthroughs of them" | J | For every game: the bot's full playthrough and a played-in-the-browser run to the ending (or to the point it cannot go on, which is then an issue), with what was done and seen. A full playthrough is continuous from a fresh start; a run stitched from saved states is labelled and does not count (review 1, item 32). | open |
| 4.4 | "document each and every issue with every game in new docs per game" | J | One doc per game under `docs/study/`. | open |
| 4.5 | "create github issues for those" | J | Every documented issue has a GitHub issue; the doc links it. | open |
| 4.6 | "put fixing agents on fixing those games and documenting the root issues" | all | Every issue is closed with the commit that fixed it or carries a written reason it stays open. Each fix names its root cause in `docs/study/ROOT-CAUSES.md`. | open |
| 4.7 | "which should also prevent similar issues from happening" | all | Each root cause has a test or a verify check that fails on the old behaviour. A last round of new games on the fixed code is counted against the first. | open |

## 5. Gallery and references

| Id | Asked | Owner | Proof | State |
|---|---|---|---|---|
| 5.1 | "every created game right now should automatically go to the gallery" | F | A finished job's game is in the gallery with no further step; a failed job leaves nothing. Tests, and a game made on the live site after the deploy appears in the live gallery. Games made before the change: see the open decision in `docs/FEEDBACK.md`. | part: merged and tested at `14f4a5a`, not deployed |
| 5.2 | "make the library functional for references ... check the existing games to see what visuals/combinations/code can be used" | F | Each published game has a reference card. A new job retrieves similar cards and reuses art choices and combinations from them; what was reused is on the job and shown to the creator. A real-model pair of similar prompts shows reuse. | part: merged (cards for published games, lazily for older ones), not deployed |
| 5.3 | "while still preserving and prioritizing what the user wants" | F | A test where the request contradicts the reference: the request wins. | part: merged (reference check; `PIPELINE_REFERENCES` art by default); a second reader is on it |
| 5.4 | "storylines should always be new" | F | The card type cannot hold a name or a line; a test proves no story text can flow from a card; the real-model pair has different stories. | part: merged (taken names are avoided; cards hold no other story text); a second reader is on it |
| 5.5 | "if games are not too similar it is better to not use any existing code than give the user a bad result" | F | A test and a real-model pair of dissimilar prompts: nothing is reused. And reuse is on by default only if a measurement with references on and off over the evals' game prompts shows games are not worse (defects left, the human verdict, cost, time); otherwise only art reuse ships (review 1, item 20). | part: merged (below the threshold nothing is used; set-ups in prompts stay off until measured) |

## 6. Difficulty and human-like playtests

| Id | Asked | Owner | Proof | State |
|---|---|---|---|---|
| 6.1 | "the bots play basically perfectly ... without accounting for the human getting used to the controls, not understanding the next steps/taking a bit of delay in each step ... and not playing perfectly" | G | Player profiles that model each of those four things, used by verification before a game is handed back. Measured: how the profiles fare on the reference games and on the study's games. | open |
| 6.2 | "almost an unbeatable boss for bit bounce" | G | The cause, with numbers (in G's doc). After the fix the average profile beats that boss within the number of tries the difficulty allows, and the live Bit Bounce is re-balanced and replayed after the deploy. A test holds the balance pass to the human profile, not the bot's pace. | open |
| 6.3 | "have the user decide the difficulty prior to the generation" | G, D | The design sheet asks for difficulty before generation; the game is built for it. A browser test. | open |
| 6.4 | "adjust the playthrough process as fit to the difficulty" | G | The profile and the pass criteria follow the chosen difficulty; a test shows the three difficulties give different verdicts on the same fight. | open |

## 7. Play tracking

| Id | Asked | Owner | Proof | State |
|---|---|---|---|---|
| 7.1 | "for every game ever created by any user" | H | Recording is in the player, not in a game's files, so games made before this round are recorded too. A browser test plays an old fixture and the events arrive. | open |
| 7.2 | "their movements/where they get stuck/what parts they play through multiple times/what missions they get stuck on, etc." | H | The events and the aggregates name each of the four: where players go, where they stop making progress, what they repeat, which missions and stages they fail or leave. | open |
| 7.3 | "store this in the codebase in files" | H | The export workflow commits aggregate files under `telemetry/`. The study's scripted sessions prove the export end to end and are kept in their own section; the human sections fill only from people (review 1, item 4). | open |
| 7.4 | "so that future games can be improved based on this feedback" | H, G, F | At least two readers use the files: G's calibration of the player profiles and F's ranking of references, each with a test on a non-empty file. | open |
| 7.5 | "this shouldn't be personalized to each user" | H | No account, address, device or free-text field is stored or committed; aggregates need a minimum number of sessions before a game appears; a test checks the wire format and the files for anything personal. The player can turn it off. Nothing a client sent reaches a committed file or a prompt unless it is a member of a closed set the code knows; hostile batches are a test (review 1, items 7 and 27). | open |

## 8. SubQ

| Id | Asked | Owner | Proof | State |
|---|---|---|---|---|
| 8.1 | "ask for a new subQ savant key and rotate it internally" | lead | The new key answers in the workspace (model list and a Savant call) and the repository secret was added by the owner. | done 2026-12-14 |
| 8.2 | "on the site there can be a functional 'generate with subQ' switch" | lead, A | The switch shows on the live site (done 06:56 UTC) **and** a game made with it on the live site finishes and plays. | part: the first live Savant job failed; cause found (SubQ answering at 55 tokens a second against 120 to 170 when the caps were tuned); adaptive fix in work in stream A |
| 8.3 | "so humans can test the generation process of diff models" | A | The site lets a creator choose the writer; a game's page says which one wrote it. | part |

## The whole

| Id | Asked | Owner | Proof | State |
|---|---|---|---|---|
| 9.1 | "an incredible bugless, great visually and great mechanically experience for any generated game with minimal required revisions" | all | The last study round on the shipped code: every game finishes generation, every game is completed in the browser, and the count of issues by severity against round A, on round A's own prompts re-made and its stored bundles replayed on the new build (review 1, item 32). Games published before the round still pass on the new build (item 9). | open |
| 9.2 | "constantly create MD files documenting what you are doing ... instead of doing it all at the end" | all | `docs/FEEDBACK.md`, the stream docs, `docs/study/`, dated as the work went. | part |
| 9.3 | "have agents talk to each other so you can preserve all the functionalities" | lead | The rulings in the integration log; the full suite and the open-world acceptance run pass on what ships; games without the new fields behave as before. | part |
| 9.4 | "everything should be deployed to main and the site at the end" | lead | `main` holds the work, the AWS deploy and the site deploy succeeded, and the live checks in this file were run against them. | open |
