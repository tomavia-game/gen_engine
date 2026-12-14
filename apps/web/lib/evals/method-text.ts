/**
 * The fixed wording of the method page: how judged scores are produced, how prices are obtained
 * and what "est." means. Everything else on that page is generated from the results. Edit here.
 */

export const METHOD_INTRO = [
  "Each suite is a fixed set of inputs (briefs, games, prompts) that the engine really hands to a model. A run gives every input to one model, or one line-up of models, through the same code the product uses, and records what came back.",
  "Almost every column is measured in code from the output: whether it parses, passes the library's checks or the game verifier, how many elements or colours it has, how long it took and what it cost. Two runs on the same inputs differ only where the model itself varies.",
  "Each number on the site is the mean per item over every repetition of the newest complete run, and n says how many values stand behind it. How models are ranked against each other is below.",
  "State on 14 December 2026: the results shown were made while the suites were being built, with one or two repetitions and on several versions of the code, so under the ranking rule below most of them are listed and not ranked. The whole-game results cover the OpenAI line-up only: the Claude line-up had not been run, and SubQ Savant answered too slowly that day for a whole game to finish inside the pipeline's time limits. The gold set of the combining suite was labelled by two models, not by a person; their agreement is stated with that suite.",
];

/** How leaderboards rank, in the order a reader needs it. The rule itself is `rankMetric` in `@gen/evals/rank`. */
export const RANKING_TEXT = [
  "A model is ranked only on a number that stands on at least three repetitions of the suite. Models vary from one run to the next, and with one or two runs a lucky or unlucky one decides the order. That is also why a suite runs fewer inputs three times rather than many inputs once.",
  "Every number shows its spread: the mean of each repetition on its own, from the lowest to the highest. On the leaderboards it is written out and drawn as a bracket over the bar.",
  "Two models next to each other whose spreads overlap are a tie and share a rank, marked “=”. The check goes down the list one neighbour at a time, so a chain of overlapping models all share the rank at the top of the chain. The next model that does not overlap the one above it takes its own position, so the ranks read like 1, =1, 3.",
  "Only runs on the same code and the same art library are ranked against each other. The newest run of a suite, made without uncommitted changes, sets which code and library count; a run on other code or another library would measure something different. The code is the version of the engine's packages, not the commit, so a commit that only changes documents or results does not split the runs.",
  "Everything else is still shown, below the ranked rows and marked “not ranked”, with the reason: fewer than three repetitions, run on older code, run on a different art library, or run with uncommitted changes. Runs made before the code and library were recorded count as older code.",
];

export const JUDGING_TEXT = [
  "Only what code cannot measure is judged: fit with the painted storybook style of the art library (image models only), readability at the size the asset is shown in play, and faithfulness to the brief. Judged columns are marked “judged” everywhere they appear.",
  "Judges are Claude Fable sub-agents working blind. Each brief becomes a folder with the brief exactly as the model received it and every model's output under a letter; the letters are shuffled per brief and no model name, price or measured number is in the folder. For image models three pictures of the same kind from the art library are added as style references. The judge scores each criterion from 1 to 5 against a written rubric that says what 1, 3 and 5 mean.",
  "At least two judges score every item. Every judge's score is kept with the mean, the number of judges and the spread (highest minus lowest score; 0 means they agreed). The packets, the key that maps letters back to models and the judges' answers are stored with the results in evals/judged.",
  "The judges are models, not people, and they are from one of the families being compared in the text suites. So far only the image suite has been judged, where no Claude model takes part.",
];

export const PRICES_TEXT = [
  "Spend is metered by the pipeline's own cost meter from the tokens and images each request used, at the list prices in the pipeline's price table (packages/pipeline/src/providers/prices.ts). Nothing is read from a provider's invoice.",
  "“est.” marks dollars for a run in which at least one model has no list price in that table. A text model without one is priced at the rates of a listed model of the same tier (GPT-6.1 Terra as GPT-6.2 Sol, GPT-6.3 Astra as GPT-6.2 Astra); an image model without one at the rates of the art library's image model. An estimate can be wrong in either direction.",
  "What the evals themselves cost is the sum of the spend recorded in the result files. On 14 December 2026 the workflow that runs the Claude models also ran by accident on ten other branches of the repository, because the file that requests runs travelled with merges and the workflow listed every branch: $42.48 was spent on runs that are not shown here. They were made on ten different versions of the code and the older art library, so the ranking rule excludes them. The workflow now runs on one branch only.",
];
